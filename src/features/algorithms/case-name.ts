export function caseDisplayName(name: string, inPll: boolean) {
  return inPll ? name.replace(/(?:\s*[-–—]\s*|\s+)perm\s*$/i, "").trimEnd() || name : name;
}
