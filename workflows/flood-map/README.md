# Flood Map

## flood-map-publish

Stages the new or changed STAC collections of an MCERT export and, with `publish_to_odr=true`, creates one [linz/flood-map](https://github.com/linz/flood-map) pull request per collection. After a PR is merged, flood-map's publish workflow copies the files to `s3://nz-flood-map/`.

```mermaid
graph LR
    get-location --> flood-map-stac --> stac-validate --> publish-odr
```

1. `get-location` gives the workflow's scratch location.
2. `flood-map-stac` ([geoprocessor](https://github.com/linz/geoprocessor)) stages one collection per modelling project and writes the list of new or changed collections.
3. `stac-validate` validates the staged collections and their items (`--recursive --checksum-links`).
4. `publish-odr` (only with `publish_to_odr=true`) runs [`publish-odr`](../raster/publish-odr.yaml) with `odr_url` for each collection, at most 5 at a time.

No new or changed collection: the workflow succeeds without validating or opening PRs. The staging root is the workflow's `target` output.

### Locations

| What    | Location                                                                                |
| ------- | --------------------------------------------------------------------------------------- |
| Source  | `s3://linz-planning-upload/flood-map/<folder>/`, a new folder per MCERT export          |
| Staging | `s3://linz-workflows-scratch/<yyyy-mm>/<dd>-<workflow name>/flood-map/<region>/<slug>/` |
| Target  | `s3://nz-flood-map/<odr_prefix><region>/<slug>/`                                        |

Staging is the `source` in each PR's `publish-odr-parameters` file. The scratch bucket expires objects after 90 days, so merge and publish the PRs before then.

### Parameters

| Parameter                     | Description                                                                 |
| ----------------------------- | --------------------------------------------------------------------------- |
| `source`                      | MCERT export folder, e.g. `s3://linz-planning-upload/flood-map/2026-12-07/` |
| `ticket`                      | Ticket ID, added to the PR title and branch                                 |
| `odr_prefix`                  | Prefix inside `s3://nz-flood-map/` for test runs; blank to publish          |
| `publish_to_odr`              | `true` to create the flood-map PRs; `false` stops after validation          |
| `version_geoprocessor_raster` | geoprocessor/raster image version                                           |
| `version_argo_tasks`          | argo-tasks image version                                                    |

### Submit

Stage and validate only:

```bash
argo submit --from wftmpl/flood-map-publish --namespace argo \
  --parameter source=s3://linz-planning-upload/flood-map/2026-12-07/ \
  --parameter ticket=TDE-1234 \
  --parameter odr_prefix=test/flood-map-e2e/ \
  --generate-name test-trs-flood-map-
```

Test PRs, targeting `s3://nz-flood-map/test/flood-map-e2e/`:

```bash
argo submit --from wftmpl/flood-map-publish --namespace argo \
  --parameter source=s3://linz-planning-upload/flood-map/2026-12-07/ \
  --parameter ticket=TDE-1234 \
  --parameter odr_prefix=test/flood-map-e2e/ \
  --parameter publish_to_odr=true \
  --generate-name test-trs-flood-map-
```

These are real PRs on linz/flood-map. Close them unless you want to test publishing to the test prefix.

Publish:

```bash
argo submit --from wftmpl/flood-map-publish --namespace argo \
  --parameter source=s3://linz-planning-upload/flood-map/2026-12-07/ \
  --parameter ticket=TDE-1234 \
  --parameter publish_to_odr=true
```
