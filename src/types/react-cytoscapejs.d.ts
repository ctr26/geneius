declare module 'react-cytoscapejs' {
  import type { ComponentType, CSSProperties } from 'react'
  import type { Core, ElementDefinition, LayoutOptions } from 'cytoscape'

  export interface CytoscapeComponentProps {
    elements: ElementDefinition[]
    stylesheet?: Array<{ selector: string; style: Record<string, string | number> }>
    layout?: LayoutOptions
    style?: CSSProperties
    cy?: (cy: Core) => void
    zoom?: number
    minZoom?: number
    maxZoom?: number
    pan?: { x: number; y: number }
    boxSelectionEnabled?: boolean
    userZoomingEnabled?: boolean
    userPanningEnabled?: boolean
    autounselectify?: boolean
    autoungrabify?: boolean
  }

  const CytoscapeComponent: ComponentType<CytoscapeComponentProps>
  export default CytoscapeComponent
}
