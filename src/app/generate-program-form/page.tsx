"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Toast from "@/components/Toast";

const GenerateProgramFormPage = () => {
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type?: "error" | "info" } | null>(null);
  
  const [formData, setFormData] = useState({
    age: "",
    height: "",
    weight: "",
    injuries: "",
    workout_days: "",
    fitness_goal: "",
    fitness_level: "",
    dietary_restrictions: "",
  });

  const { user } = useUser();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user) {
      setToast({ message: "Please sign in to generate a program", type: "error" });
      return;
    }

    setLoading(true);
    
    try {
      const response = await fetch("/api/generate-program", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          age: parseInt(formData.age),
          height: formData.height,
          weight: formData.weight,
          injuries: formData.injuries || "none",
          workout_days: parseInt(formData.workout_days),
          fitness_goal: formData.fitness_goal,
          fitness_level: formData.fitness_level,
          dietary_restrictions: formData.dietary_restrictions || "none",
        }),
      });

      const data = await response.json();

      if (data.success) {
        setToast({ message: "Program generated successfully! Redirecting...", type: "info" });
        setTimeout(() => {
          router.push("/profile");
        }, 1500);
      } else {
        setToast({ message: data.error || "Failed to generate program", type: "error" });
      }
    } catch (error) {
      console.error("Error generating program:", error);
      setToast({ message: "Failed to generate program. Please try again.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="flex flex-col min-h-screen text-foreground overflow-hidden pb-6 pt-24">
      <div className="container mx-auto px-4 h-full max-w-3xl">
        {/* Toast */}
        {toast && (
          <Toast
            message={toast.message}
            type={toast.type}
            onClose={() => setToast(null)}
          />
        )}

        {/* Title */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold font-mono">
            <span>Generate Your </span>
            <span className="text-primary uppercase">Fitness Program</span>
          </h1>
          <p className="text-muted-foreground mt-2">
            Fill in your details to get a personalized fitness and nutrition plan
          </p>
        </div>

        {/* Form */}
        <Card className="bg-card/90 backdrop-blur-sm border border-border p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Personal Info */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="age" className="block text-sm font-medium mb-2">
                  Age *
                </label>
                <input
                  type="number"
                  id="age"
                  name="age"
                  required
                  min="10"
                  max="100"
                  value={formData.age}
                  onChange={handleChange}
                  className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="25"
                />
              </div>

              <div>
                <label htmlFor="height" className="block text-sm font-medium mb-2">
                  Height *
                </label>
                <input
                  type="text"
                  id="height"
                  name="height"
                  required
                  value={formData.height}
                  onChange={handleChange}
                  className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="175cm"
                />
              </div>

              <div>
                <label htmlFor="weight" className="block text-sm font-medium mb-2">
                  Weight *
                </label>
                <input
                  type="text"
                  id="weight"
                  name="weight"
                  required
                  value={formData.weight}
                  onChange={handleChange}
                  className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="70kg"
                />
              </div>
            </div>

            {/* Fitness Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="fitness_level" className="block text-sm font-medium mb-2">
                  Fitness Level *
                </label>
                <select
                  id="fitness_level"
                  name="fitness_level"
                  required
                  value={formData.fitness_level}
                  onChange={handleChange}
                  className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select level</option>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>

              <div>
                <label htmlFor="workout_days" className="block text-sm font-medium mb-2">
                  Workout Days per Week *
                </label>
                <select
                  id="workout_days"
                  name="workout_days"
                  required
                  value={formData.workout_days}
                  onChange={handleChange}
                  className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select days</option>
                  <option value="3">3 days</option>
                  <option value="4">4 days</option>
                  <option value="5">5 days</option>
                  <option value="6">6 days</option>
                  <option value="7">7 days</option>
                </select>
              </div>
            </div>

            {/* Fitness Goal */}
            <div>
              <label htmlFor="fitness_goal" className="block text-sm font-medium mb-2">
                Fitness Goal *
              </label>
              <select
                id="fitness_goal"
                name="fitness_goal"
                required
                value={formData.fitness_goal}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Select goal</option>
                <option value="Build muscle">Build Muscle</option>
                <option value="Lose weight">Lose Weight</option>
                <option value="Get fit">Get Fit</option>
                <option value="Improve endurance">Improve Endurance</option>
                <option value="Increase strength">Increase Strength</option>
              </select>
            </div>

            {/* Injuries */}
            <div>
              <label htmlFor="injuries" className="block text-sm font-medium mb-2">
                Injuries or Limitations (Optional)
              </label>
              <textarea
                id="injuries"
                name="injuries"
                value={formData.injuries}
                onChange={handleChange}
                rows={3}
                className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="e.g., knee pain, back issues, etc."
              />
            </div>

            {/* Dietary Restrictions */}
            <div>
              <label htmlFor="dietary_restrictions" className="block text-sm font-medium mb-2">
                Dietary Restrictions (Optional)
              </label>
              <textarea
                id="dietary_restrictions"
                name="dietary_restrictions"
                value={formData.dietary_restrictions}
                onChange={handleChange}
                rows={3}
                className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="e.g., vegetarian, vegan, gluten-free, etc."
              />
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={loading}
              className="w-full py-6 text-lg font-medium"
            >
              {loading ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Generating Your Program...
                </>
              ) : (
                "Generate My Fitness Program"
              )}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};

export default GenerateProgramFormPage;
