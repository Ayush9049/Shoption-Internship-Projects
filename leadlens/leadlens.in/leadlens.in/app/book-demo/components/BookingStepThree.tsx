"use client";

import PlanCard from "./PlanCard";

interface BookingStepThreeProps {
  formData: {
    painPlan: string;
  };
  handleChange: (e: { target: { name: string; value: string } }) => void;
  onBack: () => void;
  onSubmitRequest: () => void;
}

export default function BookingStepThree({
  formData,
  handleChange,
  onBack,
  onSubmitRequest,
}: BookingStepThreeProps) {
  const handleSelectPlan = (planValue: string) => {
    handleChange({
      target: {
        name: "painPlan",
        value: planValue,
      },
    });
  };

  const plans = [
    {
      title: "Connect",
      description: "Best for small sales teams starting out.",
      price: "₹1,999",
      value: "Connect",
      isPopular: false,
      features: [
        "Up to 10 active warriors",
        "Call logs stored for 14 days",
        "Basic analytics report",
        "Auto call duration logging",
        "Standard Email support",
        "Offline local database sync"
      ],
      buttonText: "Choose Connect"
    },
    {
      title: "Insight",
      description: "For expanding teams needing group leaders.",
      price: "₹8,999",
      value: "Insight",
      isPopular: false,
      features: [
        "Up to 50 active warriors & leaders",
        "Call logs stored for 60 days",
        "Automated Excel exports",
        "Dedicated Group Leaders view",
        "CSV & PDF report downloads",
        "Priority Email & Chat support"
      ],
      buttonText: "Choose Insight"
    },
    {
      title: "Intelligence",
      description: "For high-performance Intelligence call centers.",
      price: "₹14,999",
      value: "Intelligence",
      isPopular: true,
      features: [
        "Up to 100 active warriors",
        "Unlimited log storage duration",
        "Advanced role administration",
        "Live call status dashboard tracking",
        "High-performance API access",
        "1-on-1 onboarding training"
      ],
      buttonText: "Choose Intelligence"
    },
    {
      title: "Autopilot",
      description: "Tailored solutions for large operations.",
      price: "Custom Pricing",
      value: "Autopilot",
      isPopular: false,
      features: [
        "Unlimited active warriors & admins",
        "Dedicated server databases",
        "Custom integrations & support",
        "Custom report layout builder",
        "SLA guaranteed server uptime",
        "Dedicated account manager support"
      ],
      buttonText: "Contact Sales"
    },
  ];

  return (
    <div className="space-y-6">
      <div className="mb-4">
        <h3 className="text-xl md:text-2xl font-bold text-white mb-1">Which solution interests you?</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-2">
        {plans.map((plan) => (
          <PlanCard
            key={plan.value}
            title={plan.title}
            description={plan.description}
            price={plan.price}
            features={plan.features}
            isPopular={plan.isPopular}
            buttonText={plan.buttonText}
            isSelected={formData.painPlan === plan.value}
            onSelect={() => handleSelectPlan(plan.value)}
          />
        ))}
      </div>

      <div className="pt-2 flex flex-col sm:flex-row gap-3 mt-4">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-1/3 py-3 rounded-xl text-sm font-semibold text-white border border-white/10 hover:bg-white/5 transition-all cursor-pointer"
        >
          &larr; Back
        </button>
        <button
          type="button"
          onClick={onSubmitRequest}
          className="flex-1 py-3 rounded-xl uppercase tracking-[0.08em] text-sm font-bold text-white transition-all duration-300 hover:opacity-90 hover:scale-[1.01] active:scale-95 cursor-pointer shadow-lg"
          style={{
            background: "linear-gradient(90deg, #00A8F5 0%, #00C583 100%)",
          }}
        >
          Submit Request
        </button>
      </div>
    </div>
  );
}
