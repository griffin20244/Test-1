export const plans = {
  monthly: { name: "اشتراک نقره‌ای", amountToman: 149000, durationDays: 30 },
  quarterly: { name: "اشتراک طلایی", amountToman: 399000, durationDays: 90 },
} as const;

export type PaidPlanId = keyof typeof plans;
