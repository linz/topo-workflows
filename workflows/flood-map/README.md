# Flood Map

## flood-map-publish

Creates one [linz/flood-map](https://github.com/linz/flood-map) pull request per new or changed STAC collection in an MCERT export. After a PR is merged, flood-map's publish workflow copies the parquet and STAC files to `s3://nz-flood-map/`.

```mermaid
graph LR
    flood-map-stac --> stac-validate --> push-to-github
```

1. `flood-map-stac` ([geoprocessor](https://github.com/linz/geoprocessor)) stages one collection per modelling project and writes the list of new or changed collections.
2. `stac-validate` validates the staged collections and their items (`--recursive --checksum-links`).
3. `push-to-github` runs [`stac github-import`](https://github.com/linz/argo-tasks#stac-github-import) for each collection, at most 5 at a time.

No new or changed collection: the workflow succeeds without validating or opening PRs.

### Locations

| What    | Location                                                                        |
| ------- | ------------------------------------------------------------------------------- |
| Source  | `s3://linz-planning-upload/flood-map/<folder>/`, a new folder per MCERT export  |
| Staging | `s3://linz-planning-shared/flood-map/<folder>/<workflow name>/<region>/<slug>/` |
| Target  | `s3://nz-flood-map/<odr_prefix><region>/<slug>/`                                |

The staging path keeps each run traceable to its export and Argo workflow. It is the `source` in the PR's `publish-odr-parameters` file, so keep it until the PR is merged and published.

### Parameters

| Parameter                     | Description                                                                 |
| ----------------------------- | --------------------------------------------------------------------------- |
| `source`                      | MCERT export folder, e.g. `s3://linz-planning-upload/flood-map/2026-12-07/` |
| `ticket`                      | Ticket ID, added to the PR title and branch                                 |
| `odr_prefix`                  | Prefix inside `s3://nz-flood-map/` for test runs; blank to publish          |
| `version_geoprocessor_raster` | geoprocessor/raster image version                                           |
| `version_argo_tasks`          | argo-tasks image version                                                    |

### Submit

Test run, PRs target `s3://nz-flood-map/test/flood-map-e2e/`:

```bash
argo submit --from wftmpl/flood-map-publish --namespace argo \
  --parameter source=s3://linz-planning-upload/flood-map/2026-12-07/ \
  --parameter ticket=TDE-1234 \
  --parameter odr_prefix=test/flood-map-e2e/ \
  --generate-name test-trs-flood-map-
```

Test runs still open real PRs on linz/flood-map. Close them unless you want to test publishing to the test prefix.

Publish:

```bash
argo submit --from wftmpl/flood-map-publish --namespace argo \
  --parameter source=s3://linz-planning-upload/flood-map/2026-12-07/ \
  --parameter ticket=TDE-1234
```
