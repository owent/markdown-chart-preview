# Vendored offline assets

[简体中文](README.zh-CN.md)

The build verifies `sha256.json` before packaging. The tracked assets include the PlantUML theme table filtered to themes with explicit MIT or Apache-2.0 grants, the Plotly 4.3.1 base-map topology, three diagrams.net stencil sets, pinned Arimo font files, and upstream licenses and font notices.

The source revisions and distribution notices are listed in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md). The dependencies and build never retrieve a renderer or asset when rendering a diagram.
