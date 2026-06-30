export function generatePolicyNumber(): string {
  const n = Math.floor(100000 + Math.random() * 900000);
  return `OSG-${new Date().getFullYear()}-${n}`;
}
