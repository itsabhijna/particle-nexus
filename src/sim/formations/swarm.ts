import { gaussian } from '../random'
import { build, type Formation } from './build'

/** A loose cloud; the drift does the rest. */
export const swarm: Formation = (count) =>
  build(count, (_, rand) => [gaussian(rand) * 0.9, gaussian(rand) * 0.6, gaussian(rand) * 0.9])
