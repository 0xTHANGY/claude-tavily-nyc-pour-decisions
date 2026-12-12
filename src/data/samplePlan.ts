import type { LiquorLicensePlan } from "../types/plan"
import { parsePlan } from './validatePlan'
import data from './samplePlan.json'

export const samplePlan: LiquorLicensePlan = parsePlan(data)
