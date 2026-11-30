import { App } from 'cdk8s';

import { ArgoEvents } from './charts/argo.events.ts';
import { ArgoExtras } from './charts/argo.extras.ts';
import { ArgoWorkflows } from './charts/argo.workflows.ts';
import { Cloudflared } from './charts/cloudflared.ts';
import { ElasticAgent } from './charts/elastic.agent.ts';
import { EventExporter } from './charts/event.exporter.ts';
import { FluentBit } from './charts/fluentbit.ts';
import { Karpenter, KarpenterNodePool } from './charts/karpenter.ts';
import { CoreDns } from './charts/kube-system.coredns.ts';
import { NodeLocalDns } from './charts/kube-system.node.local.dns.ts';
import { PriorityClasses } from './charts/priority.class.ts';
import {
  ArgoDbInstanceName,
  CfnOutputKeys,
  ClusterName,
  ScratchBucketName,
  UseNodeLocalDns,
  validateKeys,
} from './constants.ts';
import { describeCluster, getCfnOutputs } from './util/cloud.formation.ts';
import { fetchSsmParameters } from './util/ssm.ts';

const app = new App();

/** CI sets `NODE_ENV=production` when deploying to the production cluster */
const isProduction = process.env['NODE_ENV'] === 'production';

async function main(): Promise<void> {
  // Get cloudformation outputs
  const [clusterCfnOutputs, argoDbCfnOutputs, ssmConfig, otelConfig, clusterConfig] = await Promise.all([
    getCfnOutputs(ClusterName),
    getCfnOutputs(ArgoDbInstanceName),
    fetchSsmParameters({
      // Config for Cloudflared to access argo-server
      cloudflaredTunnelId: '/eks/cloudflared/argo/tunnelId',
      cloudflaredTunnelSecret: '/eks/cloudflared/argo/tunnelSecret',
      cloudflaredTunnelName: '/eks/cloudflared/argo/tunnelName',
      cloudflaredAccountId: '/eks/cloudflared/argo/accountId',

      // Config for the GitHub App used to raise pull requests
      githubAppId: '/eks/github/argo-tasks/appId',
      githubAppPrivateKey: '/eks/github/argo-tasks/privateKey',
      githubAppInstallationId: '/eks/github/argo-tasks/installationId',

      // Argo Database connection password
      argoDbPassword: '/eks/argo/postgres/password',

      // Argo Workflows secrets for S3 Batch Operations Restore
      s3BatchRestoreAccountIdHydro: '/eks/S3BatchRestore/accountIdHydro',
      s3BatchRestoreAccountIdTopo: '/eks/S3BatchRestore/accountIdTopo',
      s3BatchRestoreAccountIdPlanning: '/eks/S3BatchRestore/accountIdPlanning',
      s3BatchRestoreRoleArn: '/eks/S3BatchRestore/roleArn',

      // Elastic Agent Fleet
      elasticFleetUrl: '/eks/elastic/fleetUrl',
      elasticFleetToken: '/eks/elastic/fleetToken',
    }),
    // Open Telemetry exporter, the SSM parameters only exist in production
    isProduction
      ? fetchSsmParameters({
          otelExporterOtlpEndpoint: '/eks/otel/exporterOtlpEndpoint',
          otelExporterOtlpHeaders: '/eks/otel/exporterOtlpHeaders',
        })
      : undefined,
    describeCluster(ClusterName),
  ]);
  const cfnOutputs = { ...clusterCfnOutputs, ...argoDbCfnOutputs };
  validateKeys(cfnOutputs);

  new PriorityClasses(app, 'priority-classes');

  const coredns = new CoreDns(app, 'dns', {});

  // Node localDNS is very expermential in this cluster, it can and will break DNS resolution
  // If there are any issues with DNS, NodeLocalDNS should be disabled first.
  if (UseNodeLocalDns) {
    const ipv6Cidr = clusterConfig.kubernetesNetworkConfig?.serviceIpv6Cidr;
    if (ipv6Cidr == null) throw new Error('Unable to use node-local-dns without ipv6Cidr');
    const nodeLocal = new NodeLocalDns(app, 'node-local-dns', { serviceIpv6Cidr: ipv6Cidr });
    nodeLocal.addDependency(coredns);
  }

  const fluentbit = new FluentBit(app, 'fluentbit', {
    saName: cfnOutputs[CfnOutputKeys.FluentBitServiceAccountName],
    clusterName: ClusterName,
  });
  fluentbit.addDependency(coredns);

  const karpenter = new Karpenter(app, 'karpenter', {
    clusterName: ClusterName,
    clusterEndpoint: cfnOutputs[CfnOutputKeys.ClusterEndpoint],
    saName: cfnOutputs[CfnOutputKeys.KarpenterServiceAccountName],
    saRoleArn: cfnOutputs[CfnOutputKeys.KarpenterServiceAccountRoleArn],
    instanceProfile: cfnOutputs[CfnOutputKeys.KarpenterDefaultInstanceProfile],
  });

  const karpenterNodePool = new KarpenterNodePool(app, 'karpenter-nodepool', {
    clusterName: ClusterName,
    clusterEndpoint: cfnOutputs[CfnOutputKeys.ClusterEndpoint],
    saName: cfnOutputs[CfnOutputKeys.KarpenterServiceAccountName],
    saRoleArn: cfnOutputs[CfnOutputKeys.KarpenterServiceAccountRoleArn],
    instanceProfile: cfnOutputs[CfnOutputKeys.KarpenterDefaultInstanceProfile],
  });

  karpenterNodePool.addDependency(karpenter);

  new ArgoWorkflows(app, 'argo-workflows', {
    namespace: 'argo',
    clusterName: ClusterName,
    saName: cfnOutputs[CfnOutputKeys.ArgoRunnerServiceAccountName],
    tempBucketName: ScratchBucketName,
    argoDbEndpoint: cfnOutputs[CfnOutputKeys.ArgoDbEndpoint],
    argoDbPassword: ssmConfig.argoDbPassword,
  });

  new ArgoEvents(app, 'argo-events', {
    namespace: 'argo-events',
    saName: cfnOutputs[CfnOutputKeys.ArgoEventsServiceAccountName],
    sqsBucketEventsQueueName: getNameFromArn(cfnOutputs[CfnOutputKeys.BucketEventsSqsQueueArn]),
  });

  new ArgoExtras(app, 'argo-extras', {
    namespace: 'argo',
    secrets: [
      /** Argo workflows interacts with github give it access to github app */
      {
        name: 'github-argo-tasks-app',
        data: {
          GITHUB_APP_ID: ssmConfig.githubAppId,
          GITHUB_APP_PRIVATE_KEY: ssmConfig.githubAppPrivateKey,
          GITHUB_APP_INSTALLATION_ID: ssmConfig.githubAppInstallationId,
        },
      },
      {
        name: 's3-batch-restore-secrets',
        data: {
          ACCOUNT_ID_HYDRO: ssmConfig.s3BatchRestoreAccountIdHydro,
          ACCOUNT_ID_TOPO: ssmConfig.s3BatchRestoreAccountIdTopo,
          ACCOUNT_ID_PLANNING: ssmConfig.s3BatchRestoreAccountIdPlanning,
          ROLE_ARN: ssmConfig.s3BatchRestoreRoleArn,
        },
      },
      ...(otelConfig
        ? [
            {
              name: 'otel-exporter',
              data: {
                OTEL_EXPORTER_OTLP_ENDPOINT: otelConfig.otelExporterOtlpEndpoint,
                OTEL_EXPORTER_OTLP_HEADERS: otelConfig.otelExporterOtlpHeaders,
              },
            },
          ]
        : []),
    ],
  });

  new Cloudflared(app, 'cloudflared', {
    namespace: 'cloudflared',
    tunnelId: ssmConfig.cloudflaredTunnelId,
    tunnelSecret: ssmConfig.cloudflaredTunnelSecret,
    tunnelName: ssmConfig.cloudflaredTunnelName,
    accountId: ssmConfig.cloudflaredAccountId,
  });

  new EventExporter(app, 'event-exporter', { namespace: 'event-exporter' });

  new ElasticAgent(app, 'elastic-agent', {
    fleetUrl: ssmConfig.elasticFleetUrl,
    fleetToken: ssmConfig.elasticFleetToken,
  });

  app.synth();
}

function getNameFromArn(arn: string): string {
  return arn.split(':').pop()!;
}

void main();
