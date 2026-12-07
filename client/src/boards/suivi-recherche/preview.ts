import { isInDevelopment, isInStaging } from "../../utils";

export function isInnovationVisible(search: string): boolean {
  return isInDevelopment()
    || (isInStaging() && new URLSearchParams(search).get("preview") === "innovation");
}
