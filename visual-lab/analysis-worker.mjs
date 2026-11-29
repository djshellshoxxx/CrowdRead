import { analyzePCM } from './metrics.mjs';
self.onmessage = ({data}) => {
  try { const analysis = analyzePCM(data.channels, data.sampleRate, progress => self.postMessage({progress})); self.postMessage({analysis}); }
  catch (error) { self.postMessage({error: String(error.message || error)}); }
};
