const GUIDELINE_RE = /guideline|guide|how[- ]?to|application|cv|resume|sop|interview|study[- ]abroad/i;

export function isGuidelinePost(category: string | null | undefined): boolean {
  return GUIDELINE_RE.test(category ?? "");
}

export function isNewsPost(category: string | null | undefined): boolean {
  return !isGuidelinePost(category);
}
