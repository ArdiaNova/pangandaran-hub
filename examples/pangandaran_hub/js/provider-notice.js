// Tells the visitor what to change in Settings when the provider refuses a model request.

/** Returns advice for a runtime trace event, or null when it is not a refused model request. */
export function noticeForTraceEvent(event) {
  if (event?.kind !== "model_call" || !event.httpStatus) return null;
  if (event.httpStatus === 404) {
    return "The provider does not know this model ID, or it has been retired. Open Settings and change the model ID.";
  }
  if (event.httpStatus === 401 || event.httpStatus === 403) {
    return "The provider rejected the key. Open Settings and check the key.";
  }
  return null;
}
