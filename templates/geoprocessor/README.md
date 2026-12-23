# geoprocessor templates

## Contents:

- [Standardise Validate](#geoprocessorraster-standardise-validate---tpl-gp-raster-standardise-validate)
- [Create Collection](#geoprocessorraster-create-collection---tpl-gp-raster-create-collection)
- [Generate Hillshade](#geoprocessorraster-generate-hillshade---tpl-gp-raster-generate-hillshade)
- [Compute Scale](#geoprocessorraster-compute-scale---tpl-gp-raster-compute-scale)
- [Standardise COPC](#geoprocessorpointcloud-standardise-copc---tpl-gp-pointcloud-standardise-copc)
- [Point Cloud Create Collection](#geoprocessorpointcloud-create-collection---tpl-gp-pointcloud-create-collection)

## geoprocessor/raster standardise-validate - `tpl-gp-raster-standardise-validate`

Template for TIFF standardisation and non-visual QA.

See [standardise_validate.py](https://github.com/linz/geoprocessor/blob/master/packages/geoprocessor-raster/src/geoprocessor_raster/standardise_validate.py)

### Template usage

```yaml
- name: standardise-validate
  templateRef:
    name: tpl-gp-raster-standardise-validate
    template: main
  arguments:
    parameters:
      - name: group_id
        value: '{{item}}'
      - name: collection_id
        value: '{{tasks.stac-setup.outputs.parameters.collection_id}}'
      - name: current_datetime
        value: '{{tasks.stac-setup.finishedAt}}'
      - name: target
        value: '{{=sprig.trimSuffix("/", tasks["get-location"].outputs.parameters.location)}}/flat/'
      - name: compression
        value: '{{= workflow.parameters.compression}}'
      - name: odr_url
        value: '{{=sprig.trim(workflow.parameters.odr_url)}}'
      - name: start_datetime
        value: '{{=sprig.trim(workflow.parameters.start_datetime)}}'
      - name: end_datetime
        value: '{{=sprig.trim(workflow.parameters.end_datetime)}}'
      - name: create_capture_area
        value: '{{=sprig.trim(workflow.parameters.create_capture_area)}}'
      - name: cutline
        value: '{{=sprig.trim(workflow.parameters.cutline)}}'
      - name: gsd
        value: '{{=sprig.trim(workflow.parameters.gsd)}}'
      - name: scale_to_resolution
        value: '{{=sprig.trim(workflow.parameters.scale_to_resolution)}}'
      - name: rescale_range
        value: '{{=tasks["compute-scale"].status == "Succeeded" ? sprig.trim(tasks["compute-scale"].outputs.parameters.rescale_range) : (sprig.trim(tasks["tile-index-validate"].outputs.parameters.data_type) == "uint16" && workflow.parameters.compression == "webp" ? sprig.trim(workflow.parameters.rescale_range) : "")}}'
      - name: rescale_gamma
        value: '{{=sprig.trim(workflow.parameters.rescale_gamma)}}'
      - name: source_epsg
        value: '{{=sprig.trim(workflow.parameters.source_epsg)}}'
      - name: target_epsg
        value: '{{=sprig.trim(workflow.parameters.target_epsg)}}'
      - name: version_geoprocessor_raster
        value: '{{= workflow.parameters.version_geoprocessor_raster}}'
    artifacts:
      - name: group_data
        from: '{{ tasks.group.outputs.artifacts.output }}'
```

The Workflow caller must have the following volume:

```yaml
volumes:
  - name: ephemeral
    emptyDir: {}
```

## geoprocessor/raster create-collection - `tpl-gp-raster-create-collection`

Template for creating a STAC collection from existing STAC items and asset TIFFs.
If TIFF footprint files exist, a `capture-area.geojson` output artifact will be created.

See [collection_from_items.py](https://github.com/linz/geoprocessor/blob/master/packages/geoprocessor-raster/src/geoprocessor_raster/collection_from_items.py)

### Template usage

```yaml
- name: create-collection
  templateRef:
    name: tpl-gp-raster-create-collection
    template: main
  arguments:
    parameters:
      - name: collection_id
        value: '{{tasks.stac-setup.outputs.parameters.collection_id}}'
      - name: linz_slug
        value: '{{tasks.stac-setup.outputs.parameters.linz_slug}}'
      - name: location
        value: '{{tasks.get-location.outputs.parameters.location}}'
      - name: current_datetime
        value: '{{tasks.stac-setup.finishedAt}}'
      - name: odr_url
        value: '{{=sprig.trim(workflow.parameters.odr_url)}}'
      - name: supplied_capture_area
        value: '{{=sprig.trim(workflow.parameters.supplied_capture_area)}}'
      - name: delete_all_existing_items
        value: '{{=sprig.trim(workflow.parameters.delete_all_existing_items)}}'
      - name: category
        value: '{{=sprig.trim(workflow.parameters.category)}}'
      - name: region
        value: '{{=sprig.trim(workflow.parameters.region)}}'
      - name: gsd
        value: '{{=sprig.trim(workflow.parameters.gsd)}}'
      - name: geographic_description
        value: '{{=sprig.trim(workflow.parameters.geographic_description)}}'
      - name: event
        value: '{{=sprig.trim(workflow.parameters.event)}}'
      - name: historic_survey_number
        value: '{{=sprig.trim(workflow.parameters.historic_survey_number)}}'
      - name: lifecycle
        value: '{{=sprig.trim(workflow.parameters.lifecycle)}}'
      - name: add_title_suffix
        value: 'true'
      - name: producer
        value: '{{workflow.parameters.producer}}'
      - name: producer_list
        value: '{{=sprig.trim(workflow.parameters.producer_list)}}'
      - name: licensor
        value: '{{workflow.parameters.licensor}}'
      - name: licensor_list
        value: '{{=sprig.trim(workflow.parameters.licensor_list)}}'
      - name: create_capture_dates
        value: 'false'
      - name: keep_description
        value: 'true'
      - name: keep_title
        value: 'true'
      - name: version_geoprocessor_raster
        value: '{{= workflow.parameters.version_geoprocessor_raster}}'
```

## geoprocessor/raster generate-hillshade - `tpl-gp-raster-generate-hillshade`

Template for creating hillshades from elevation TIFFs (DEM / DSM).
See [generate_hillshade.py](https://github.com/linz/geoprocessor/pull/1253)

### Template usage

```yaml
- name: generate-hillshade
  templateRef:
    name: tpl-gp-raster-generate-hillshade
    template: main
  arguments:
    parameters:
      - name: group_id
        value: '{{item}}'
      - name: hillshade_preset
        value: '{{=sprig.trim(workflow.parameters.hillshade_preset)}}'
      - name: version_geoprocessor_raster
        value: '{{= workflow.parameters.version_geoprocessor_raster}}'
      - name: target # not using flat/ here, but {{workflow.parameters.hillshade_preset}}/ to keep temporary HS output separate
        value: '{{=sprig.trimSuffix("/", tasks["get-location"].outputs.parameters.location)}}/{{workflow.parameters.hillshade_preset}}/flat/'
      - name: collection_id
        value: '{{tasks.stac-setup-hillshade.outputs.parameters.collection_id}}'
      - name: gsd
        value: '{{=sprig.trim(workflow.parameters.gsd)}}'
      - name: current_datetime
        value: '{{tasks.stac-setup-hillshade.finishedAt}}'
      - name: odr_url
        value: '{{=sprig.trim(workflow.parameters.odr_url)}}'
    artifacts:
      - name: group_data
        from: '{{tasks.group.outputs.artifacts.output}}'
  withParam: '{{tasks.group.outputs.parameters.output}}'
```

The Workflow caller must have the following volume:

```yaml
volumes:
  - name: ephemeral
    emptyDir: {}
```

## geoprocessor/raster compute-scale - `tpl-gp-raster-compute-scale`

Template for computing the source pixel range to scale 16-bit TIFFs to 8-bit from the low and high percentiles of all source TIFFs.
Outputs the `rescale_range` parameter for `tpl-gp-raster-standardise-validate`.

Large datasets are grouped by size with `tpl-at-group`, then `compute-scale` sums the saved histograms.

See [compute_scale.py](https://github.com/linz/geoprocessor/blob/master/packages/geoprocessor-raster/src/geoprocessor_raster/compute_scale.py)

### Template usage

```yaml
- name: compute-scale
  templateRef:
    name: tpl-gp-raster-compute-scale
    template: main
  arguments:
    parameters:
      - name: rescale_clip_low_percentile
        value: '{{=sprig.trim(workflow.parameters.rescale_clip_low_percentile)}}'
      - name: rescale_clip_high_percentile
        value: '{{=sprig.trim(workflow.parameters.rescale_clip_high_percentile)}}'
      - name: rescale_per_band
        value: '{{=sprig.trim(workflow.parameters.rescale_per_band)}}'
      - name: histogram_dir
        value: '{{=sprig.trimSuffix("/", tasks["get-location"].outputs.parameters.location)}}/compute-scale/histograms/'
      - name: version_geoprocessor_raster
        value: '{{= workflow.parameters.version_geoprocessor_raster}}'
    artifacts:
      - name: files
        from: '{{ tasks.tile-index-validate.outputs.artifacts.files }}'
```

Histograms per group of source TIFFs from `tpl-at-group` with a `group_size`, before the `compute-scale` task above:

```yaml
- name: compute-scale-histograms
  templateRef:
    name: tpl-gp-raster-compute-scale
    template: main
  arguments:
    parameters:
      - name: group_id
        value: '{{item}}'
      - name: histogram_dir
        value: '{{=sprig.trimSuffix("/", tasks["get-location"].outputs.parameters.location)}}/compute-scale/histograms/'
      - name: version_geoprocessor_raster
        value: '{{= workflow.parameters.version_geoprocessor_raster}}'
    artifacts:
      - name: group_data
        from: '{{ tasks.compute-scale-group.outputs.artifacts.output }}'
  withParam: '{{ tasks.compute-scale-group.outputs.parameters.output }}'
```

## geoprocessor/pointcloud standardise-copc - `tpl-gp-pointcloud-standardise-copc`

Template for merging the point cloud files (LAS/LAZ) of each output tile into one Cloud Optimized Point Cloud (COPC) file, `<tile>.copc.laz`.
Input is a group of `tile-index-validate` output tiles from `tpl-at-group`.

See [standardise_copc.py](https://github.com/linz/geoprocessor/blob/master/packages/geoprocessor-pointcloud/src/geoprocessor_pointcloud/standardise_copc.py)

### Template usage

```yaml
- name: standardise-copc
  templateRef:
    name: tpl-gp-pointcloud-standardise-copc
    template: main
  arguments:
    parameters:
      - name: group_id
        value: '{{item}}'
      - name: target
        value: '{{=sprig.trimSuffix("/", tasks["get-location"].outputs.parameters.location)}}/flat/'
      - name: source_crs
        value: '{{ tasks.tile-index-validate.outputs.parameters.crs }}'
      - name: version_geoprocessor_pointcloud
        value: '{{= workflow.parameters.version_geoprocessor_pointcloud}}'
      - name: collection_id
        value: '{{ tasks.stac-setup.outputs.parameters.collection_id }}'
      - name: start_datetime
        value: '{{=sprig.trim(workflow.parameters.start_datetime)}}'
      - name: end_datetime
        value: '{{=sprig.trim(workflow.parameters.end_datetime)}}'
      - name: current_datetime
        value: '{{tasks.stac-setup.finishedAt}}'
      - name: odr_url
        value: '{{=sprig.trim(workflow.parameters.odr_url)}}'
      - name: domain
        value: '{{=sprig.trim(workflow.parameters.domain)}}'
    artifacts:
      - name: group_data
        from: '{{ tasks.group.outputs.artifacts.output }}'
  depends: 'group && get-location && stac-setup'
  withParam: '{{ tasks.group.outputs.parameters.output }}'
```

The Workflow caller must have the following volume:

```yaml
volumes:
  - name: ephemeral
    emptyDir: {}
```

## geoprocessor/pointcloud create-collection - `tpl-gp-pointcloud-create-collection`

Template for creating a STAC collection from the STAC items and COPC files created by `tpl-gp-pointcloud-standardise-copc`.

### Template usage

```yaml
- name: create-collection
  templateRef:
    name: tpl-gp-pointcloud-create-collection
    template: main
  arguments:
    parameters:
      - name: collection_id
        value: '{{tasks.stac-setup.outputs.parameters.collection_id}}'
      - name: linz_slug
        value: '{{tasks.stac-setup.outputs.parameters.linz_slug}}'
      - name: location
        value: '{{=sprig.trimSuffix("/", tasks["get-location"].outputs.parameters.location)}}/flat/'
      - name: current_datetime
        value: '{{tasks.stac-setup.finishedAt}}'
      - name: odr_url
        value: '{{=sprig.trim(workflow.parameters.odr_url)}}'
      - name: region
        value: '{{=sprig.trim(workflow.parameters.region)}}'
      - name: geographic_description
        value: '{{=sprig.trim(workflow.parameters.geographic_description)}}'
      - name: lifecycle
        value: '{{=sprig.trim(workflow.parameters.lifecycle)}}'
      - name: producer
        value: '{{workflow.parameters.producer}}'
      - name: producer_list
        value: '{{=sprig.trim(workflow.parameters.producer_list)}}'
      - name: licensor
        value: '{{workflow.parameters.licensor}}'
      - name: licensor_list
        value: '{{=sprig.trim(workflow.parameters.licensor_list)}}'
      - name: version_geoprocessor_pointcloud
        value: '{{= workflow.parameters.version_geoprocessor_pointcloud}}'
  depends: 'standardise-copc'
```
