import type { ComponentType } from 'react'
import type { SceneId } from './scenes'
import BullpenSection from '../components/home/BullpenSection'
import FactorySection from '../components/home/FactorySection'
import JonasSection from '../components/home/JonasSection'
import RunningSection from '../components/home/RunningSection'
import TripsSection from '../components/home/TripsSection'
import WritingSection from '../components/home/WritingSection'

export interface HomeSection {
  /** Also the section's anchor, e.g. `/#running`. */
  id: string
  title: string
  scene: SceneId
  Component: ComponentType
}

/** Homepage sections in reading order. To add one, write its component and add a line here. */
export const homeSections: HomeSection[] = [
  { id: 'bullpen', title: 'bullpen', scene: 'bullpen', Component: BullpenSection },
  { id: 'factory', title: 'software factory', scene: 'factory', Component: FactorySection },
  { id: 'jonas', title: 'jonas', scene: 'jonas', Component: JonasSection },
  { id: 'writing', title: 'writing', scene: 'writing', Component: WritingSection },
  { id: 'trips', title: 'trips', scene: 'trips', Component: TripsSection },
  { id: 'running', title: 'running', scene: 'running', Component: RunningSection },
]
