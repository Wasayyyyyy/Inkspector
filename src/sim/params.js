// Model parameters (SPEC §3). DEFAULT_PARAMS is frozen; models work on a merged copy.

/** Default parameter values. `tReview` is set by calibration; 0.5 until then (SPEC §6). */
export const DEFAULT_PARAMS = Object.freeze({
  seed: 42,
  nDocuments: 200,
  validationDocs: 150,
  forgeryRate: 0.165, // share of forged receipts in Find it again! (163 of 988)
  nEdits: 1,
  consistentEditRate: 0.37, // Find it again! train+val: 27 of 73 amount edits changed linked totals too
  pixelTraceStrength: 0.7,
  typoTraceStrength: 0.6,
  artifactRate: 0.1,
  ocrErrorRate: 0.05,
  agentFailureRate: 0,
  visionZThreshold: 2.5,
  typoZThreshold: 2.5,
  ocrConfMin: 0.6,
  misreadWeight: 0.3,
  signalThreshold: 0.5,
  wPix: 1,
  wTypo: 1,
  wSem: 1,
  corroborationBonus: 1,
  isolationPenalty: 0.5,
  bias: 2.5,
  tHigh: 0.85,
  targetRecall: 0.95,
  tReview: 0.5,
  showLayer: 'suspicion',
});

/** Slider / switch / chooser descriptions for the UI, grouped. */
export const PARAM_META = Object.freeze([
  { key: 'seed', label: 'Random seed', min: 0, max: 99999, step: 1, group: 'Run', help: 'Same seed + same parameters reproduce identical results.' },
  { key: 'nDocuments', label: 'Documents per run', min: 50, max: 1000, step: 10, group: 'Run', help: 'Documents in the test batch of a benchmark run.' },
  { key: 'validationDocs', label: 'Validation documents', min: 50, max: 500, step: 10, group: 'Run', help: 'Separate batch used only to calibrate thresholds.' },

  { key: 'forgeryRate', label: 'Forgery rate', min: 0, max: 0.5, step: 0.005, group: 'Forgery', help: 'Share of documents that are forged.' },
  { key: 'nEdits', label: 'Edits per forgery', min: 1, max: 3, step: 1, group: 'Forgery', help: 'Edit operations applied to each forged document.' },
  { key: 'consistentEditRate', label: 'Consistent-edit rate', min: 0, max: 1, step: 0.05, group: 'Forgery', help: 'Chance the forger keeps the arithmetic valid.' },
  { key: 'pixelTraceStrength', label: 'Pixel trace strength', min: 0, max: 1, step: 0.05, group: 'Forgery', help: 'Forensic pixel trace left by an edit (0 = none, e.g. after re-scan).' },
  { key: 'typoTraceStrength', label: 'Typography trace strength', min: 0, max: 1, step: 0.05, group: 'Forgery', help: 'Font mismatch left by an edit.' },

  { key: 'artifactRate', label: 'Harmless artifact rate', min: 0, max: 0.3, step: 0.01, group: 'Noise', help: 'Per-word chance of a stamp or fold that looks suspicious to pixel checks.' },
  { key: 'ocrErrorRate', label: 'OCR error rate', min: 0, max: 0.2, step: 0.01, group: 'Noise', help: 'Per-amount chance that OCR misreads a digit.' },
  { key: 'agentFailureRate', label: 'Agent failure rate', min: 0, max: 0.3, step: 0.01, group: 'Noise', help: 'Per-agent, per-document outage chance.' },

  { key: 'visionZThreshold', label: 'Vision z threshold', min: 1, max: 5, step: 0.1, group: 'Detection', help: 'z-score above which a pixel check reports evidence.' },
  { key: 'typoZThreshold', label: 'Typography z threshold', min: 1, max: 5, step: 0.1, group: 'Detection', help: 'z-score above which a font mismatch is reported.' },
  { key: 'ocrConfMin', label: 'OCR confidence minimum', min: 0, max: 1, step: 0.05, group: 'Detection', help: 'Rule failures on words read below this confidence are marked "likely misread".' },
  { key: 'misreadWeight', label: 'Misread weight', min: 0, max: 1, step: 0.05, group: 'Detection', help: 'Multiplier on a semantic score when it is likely an OCR misread.' },

  { key: 'signalThreshold', label: 'Signal threshold', min: 0, max: 1, step: 0.05, group: 'Fusion', help: 'A modality counts as a signal above this score.' },
  { key: 'wPix', label: 'Weight: pixel', min: 0, max: 2, step: 0.1, group: 'Fusion', help: 'Fusion weight of vision evidence.' },
  { key: 'wTypo', label: 'Weight: typography', min: 0, max: 2, step: 0.1, group: 'Fusion', help: 'Fusion weight of typography evidence.' },
  { key: 'wSem', label: 'Weight: semantic', min: 0, max: 2, step: 0.1, group: 'Fusion', help: 'Fusion weight of rule evidence.' },
  { key: 'corroborationBonus', label: 'Corroboration bonus', min: 0, max: 2, step: 0.1, group: 'Fusion', help: 'Bonus per extra modality agreeing on the same word.' },
  { key: 'isolationPenalty', label: 'Isolation penalty', min: 0, max: 2, step: 0.1, group: 'Fusion', help: 'Penalty when only one modality fires on a word.' },
  { key: 'bias', label: 'Logistic bias', min: 0, max: 5, step: 0.1, group: 'Fusion', help: 'Offset of the logistic fusion function.' },

  { key: 'tHigh', label: 'High-risk threshold', min: 0.5, max: 1, step: 0.01, group: 'Calibration', help: 'Document score for the High risk tier.' },
  { key: 'targetRecall', label: 'Target recall', min: 0.8, max: 0.99, step: 0.01, group: 'Calibration', help: 'Recall the review threshold is calibrated to on the validation batch.' },

  { key: 'showLayer', label: 'Heatmap layer', type: 'choice', options: ['none', 'ela', 'noise', 'grid', 'suspicion'], group: 'Display', help: 'Overlay shown on the receipt.' },
]);
