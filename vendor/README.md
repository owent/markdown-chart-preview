# Vendored offline assets

The build verifies `sha256.json` before packaging. The tracked assets include the generated PlantUML theme table, the Plotly 4.3.1 base-map topology, three diagrams.net stencil sets, the upstream Excalidraw and Viz.js licenses, and attribution extracted from Excalidraw's bundled font metadata.

The source revisions and distribution notices are listed in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md). The dependencies and build never retrieve a renderer or asset when rendering a diagram.
