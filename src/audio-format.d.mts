export interface AudioHeaderHint {container: string|null; codec: string|null}
export const HEADER_LIMIT: number;
export function inspectAudioHeader(input: ArrayBuffer): AudioHeaderHint;
export function formatHint(info: AudioHeaderHint): string;
export const conversionGuidance: string;
