export function forecast(history, workflowId) {
  let failures = 0;
  let count = 0;
  for (let i = history.length - 1; i >= 0 && count < 30; i--) {
    if (history[i].workflowId === workflowId) {
      failures += history[i].actual;
      count++;
    }
  }
  return (failures + 1) / (count + 2);
}