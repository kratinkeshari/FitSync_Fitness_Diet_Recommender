"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useUser } from "@clerk/nextjs";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import Toast from "@/components/Toast";

const countries = [
  "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda", "Argentina", "Armenia", "Australia", "Austria",
  "Azerbaijan", "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bhutan",
  "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil", "Brunei", "Bulgaria", "Burkina Faso", "Burundi", "Cabo Verde", "Cambodia",
  "Cameroon", "Canada", "Central African Republic", "Chad", "Chile", "China", "Colombia", "Comoros", "Congo", "Costa Rica",
  "Croatia", "Cuba", "Cyprus", "Czech Republic", "Denmark", "Djibouti", "Dominica", "Dominican Republic", "Ecuador", "Egypt",
  "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia", "Fiji", "Finland", "France", "Gabon",
  "Gambia", "Georgia", "Germany", "Ghana", "Greece", "Grenada", "Guatemala", "Guinea", "Guinea-Bissau", "Guyana",
  "Haiti", "Honduras", "Hungary", "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Israel",
  "Italy", "Jamaica", "Japan", "Jordan", "Kazakhstan", "Kenya", "Kiribati", "Kuwait", "Kyrgyzstan", "Laos",
  "Latvia", "Lebanon", "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg", "Madagascar", "Malawi",
  "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands", "Mauritania", "Mauritius", "Mexico", "Micronesia", "Moldova",
  "Monaco", "Mongolia", "Montenegro", "Morocco", "Mozambique", "Myanmar", "Namibia", "Nauru", "Nepal", "Netherlands",
  "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Korea", "North Macedonia", "Norway", "Oman", "Palau", "Palestine",
  "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Poland", "Portugal", "Qatar", "Romania", "Russia",
  "Rwanda", "Saint Kitts and Nevis", "Saint Lucia", "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe", "Saudi Arabia", "Senegal", "Serbia",
  "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Korea", "South Sudan",
  "Spain", "Sri Lanka", "Sudan", "Suriname", "Sweden", "Switzerland", "Syria", "Taiwan", "Tajikistan", "Tanzania",
  "Thailand", "Timor-Leste", "Togo", "Tonga", "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan", "Tuvalu", "Uganda",
  "Ukraine", "United Arab Emirates", "United Kingdom", "United States", "Uruguay", "Uzbekistan", "Vanuatu", "Vatican City", "Venezuela", "Vietnam",
  "Yemen", "Zambia", "Zimbabwe"
];

const GeneratePlanPage = () => {
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type?: "error" | "info" } | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<any>(null);
  
  const [formData, setFormData] = useState({
    gender: "",
    fitness_goal: "",
    age: "",
    height: "",
    height_unit: "cm",
    weight: "",
    weight_unit: "kg",
    dietary_preference: "",
    country: "",
    injury: "",
    medical_condition: "",
    fitness_level: "",
    workoutEnvironment: "",
    workout_days: [] as string[],
  });

  const { user } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const onFormPage = pathname?.startsWith("/generate-plan");
  const onAIPage = pathname?.startsWith("/generate-program");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user) {
      setToast({ message: "Please sign in to generate a program", type: "error" });
      return;
    }

    if (formData.workout_days.length === 0) {
      setToast({ message: "Please select at least one workout day", type: "error" });
      return;
    }

    if (!formData.workoutEnvironment) {
      setToast({ message: "Please select a workout environment (Home or Gym)", type: "error" });
      return;
    }

    setLoading(true);
    
    try {
      // BMI calculation (non-invasive; not sent to backend)
      const heightValue = parseFloat(formData.height);
      const weightValue = parseFloat(formData.weight);
      const heightMeters = formData.height_unit === "cm"
        ? heightValue / 100
        : formData.height_unit === "inches"
          ? heightValue * 0.0254
          : heightValue; // fallback if units change in future
      const weightKg = formData.weight_unit === "kg"
        ? weightValue
        : formData.weight_unit === "pound"
          ? weightValue * 0.453592
          : weightValue; // fallback
      const bmi = weightKg / (heightMeters * heightMeters);
      let bmi_category = "";
      if (bmi < 18.5) bmi_category = "underweight";
      else if (bmi >= 18.5 && bmi <= 25) bmi_category = "normal";
      else if (bmi > 25 && bmi < 30) bmi_category = "overweight";
      else bmi_category = "obesity";
      console.log(`${bmi} ${bmi_category}`);
      // Values available for future use if needed
      // console.log("BMI", { bmi: Number(bmi.toFixed(2)), bmiCategory });
      const response = await fetch("/api/generate-program", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: user.id,
          gender: formData.gender,
          fitness_goal: formData.fitness_goal,
          age: parseInt(formData.age),
          height: `${formData.height}${formData.height_unit}`,
          weight: `${formData.weight}${formData.weight_unit}`,
          dietary_preference: formData.dietary_preference,
          country: formData.country,
          injury: formData.injury || "NA",
          medical_condition: formData.medical_condition || "none",
          fitness_level: formData.fitness_level,
          workoutEnvironment: formData.workoutEnvironment,
          workout_days: formData.workout_days.join(", "),
        }),
      });

      const data = await response.json();

      if (data.success) {
        setGeneratedPlan(data.data);
        setToast({ message: "Program generated successfully!", type: "info" });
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

  const handleCheckboxChange = (day: string) => {
    setFormData({
      ...formData,
      workout_days: formData.workout_days.includes(day)
        ? formData.workout_days.filter(d => d !== day)
        : [...formData.workout_days, day],
    });
  };

  return (
    <div className="flex flex-col min-h-screen text-foreground overflow-hidden pb-6 pt-24">
      <div className="container mx-auto px-4 h-full max-w-5xl">
        {/* Toast */}
        {toast && (
          <Toast
            message={toast.message}
            type={toast.type}
            onClose={() => setToast(null)}
          />
        )}

        {/* Tabs */}
        <div className="flex justify-center gap-4 mb-6">
          <Button
            onClick={() => router.push("/generate-program")}
            variant={onAIPage ? undefined : "outline"}
            className={onAIPage ? "bg-primary text-primary-foreground hover:bg-primary/90" : undefined}
          >
            Talk to our AI Bot
          </Button>
          <Button
            onClick={() => router.push("/generate-plan")}
            variant={onFormPage ? undefined : "outline"}
            className={onFormPage ? "bg-primary text-primary-foreground hover:bg-primary/90" : undefined}
          >
            Generate via Form
          </Button>
        </div>

        {/* Title */}
        <div className="text-center mb-8">
          {!generatedPlan ? (
            <>
              <h1 className="text-3xl font-bold font-mono">
                <span>Generate Your </span>
                <span className="text-primary uppercase">Fitness Program</span>
              </h1>
              <p className="text-muted-foreground mt-2">
                Fill in your details to get a personalized fitness and nutrition plan
              </p>
            </>
          ) : (
            <h1 className="text-3xl font-bold font-mono">Generated Plan</h1>
          )}
        </div>

        {!generatedPlan ? (
          /* Form */
          <Card className="bg-card/90 backdrop-blur-sm border border-border p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Gender */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Gender *
                </label>
                <div className="flex gap-6">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="gender"
                      value="male"
                      required
                      checked={formData.gender === "male"}
                      onChange={handleChange}
                      className="w-4 h-4 text-primary bg-background border-border focus:ring-primary"
                    />
                    <span className="text-sm">Male</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="gender"
                      value="female"
                      required
                      checked={formData.gender === "female"}
                      onChange={handleChange}
                      className="w-4 h-4 text-primary bg-background border-border focus:ring-primary"
                    />
                    <span className="text-sm">Female</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="gender"
                      value="other"
                      required
                      checked={formData.gender === "other"}
                      onChange={handleChange}
                      className="w-4 h-4 text-primary bg-background border-border focus:ring-primary"
                    />
                    <span className="text-sm">Other</span>
                  </label>
                </div>
              </div>

              {/* Fitness Goal and Age */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    <option value="muscle_gain">Muscle Gain</option>
                    <option value="fat_burn">Fat Burn</option>
                    <option value="maintain">Maintain</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="age" className="block text-sm font-medium mb-2">
                    Age *
                  </label>
                  <input
                    type="number"
                    id="age"
                    name="age"
                    required
                    max="100"
                    step="1"
                    value={formData.age}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="25"
                  />
                </div>
              </div>

              {/* Height and Weight */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="height" className="block text-sm font-medium mb-2">
                    Height *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      id="height"
                      name="height"
                      required
                      value={formData.height}
                      onChange={handleChange}
                      className="flex-1 px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="175"
                    />
                    <select
                      name="height_unit"
                      required
                      value={formData.height_unit}
                      onChange={handleChange}
                      className="px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="cm">cm</option>
                      <option value="inches">inches</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="weight" className="block text-sm font-medium mb-2">
                    Weight *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      id="weight"
                      name="weight"
                      required
                      value={formData.weight}
                      onChange={handleChange}
                      className="flex-1 px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="70"
                    />
                    <select
                      name="weight_unit"
                      required
                      value={formData.weight_unit}
                      onChange={handleChange}
                      className="px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="kg">kg</option>
                      <option value="pound">pound</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Dietary Preference and Country */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="dietary_preference" className="block text-sm font-medium mb-2">
                    Dietary Preference *
                  </label>
                  <select
                    id="dietary_preference"
                    name="dietary_preference"
                    required
                    value={formData.dietary_preference}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">Select preference</option>
                    <option value="non_vegetarian">Non Vegetarian</option>
                    <option value="eggetarian">Eggetarian</option>
                    <option value="vegetarian">Vegetarian</option>
                    <option value="vegan">Vegan</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="country" className="block text-sm font-medium mb-2">
                    Country *
                  </label>
                  <select
                    id="country"
                    name="country"
                    required
                    value={formData.country}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">Select country</option>
                    {countries.map((country) => (
                      <option key={country} value={country}>
                        {country}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Injury and Medical Condition */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="injury" className="block text-sm font-medium mb-2">
                    Injury *
                  </label>
                  <input
                    type="text"
                    id="injury"
                    name="injury"
                    required
                    value={formData.injury}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Type condition or NA if none"
                  />
                </div>

                <div>
                  <label htmlFor="medical_condition" className="block text-sm font-medium mb-2">
                    Medical Condition *
                  </label>
                  <input
                    type="text"
                    id="medical_condition"
                    name="medical_condition"
                    required
                    value={formData.medical_condition}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Type condition or none"
                  />
                </div>
              </div>

              {/* Fitness Level */}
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

              {/* Workout Environment */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Workout Environment *
                </label>
                <div className="flex gap-6">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="workoutEnvironment"
                      value="Home"
                      required
                      checked={formData.workoutEnvironment === "Home"}
                      onChange={handleChange}
                      className="w-4 h-4 text-primary bg-background border-border focus:ring-primary"
                    />
                    <span className="text-sm">Home</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="workoutEnvironment"
                      value="Gym"
                      required
                      checked={formData.workoutEnvironment === "Gym"}
                      onChange={handleChange}
                      className="w-4 h-4 text-primary bg-background border-border focus:ring-primary"
                    />
                    <span className="text-sm">Gym</span>
                  </label>
                </div>
              </div>

              {/* Workout Days */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Workout Days * (Select at least one)
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => (
                    <label key={day} className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.workout_days.includes(day)}
                        onChange={() => handleCheckboxChange(day)}
                        className="w-4 h-4 text-primary bg-background border-border rounded focus:ring-primary"
                      />
                      <span className="text-sm">{day}</span>
                    </label>
                  ))}
                </div>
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
        ) : (
          /* Generated Plan Display */
          <div className="space-y-6">
            <Card className="bg-card/90 backdrop-blur-sm border border-border p-6">
              <h2 className="text-2xl font-bold mb-4 text-primary">Your Workout Plan</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold mb-2">Schedule</h3>
                  <p className="text-muted-foreground">
                    {generatedPlan.workoutPlan.schedule?.join(", ") || "Not specified"}
                  </p>
                </div>
                {generatedPlan.workoutPlan.exercises?.map((exercise: any, idx: number) => (
                  <div key={idx} className="border-t border-border pt-4">
                    <h3 className="text-lg font-semibold mb-2">{exercise.day}</h3>
                    <ul className="space-y-2">
                      {exercise.routines?.map((routine: any, ridx: number) => (
                        <li key={ridx} className="text-muted-foreground">
                          {routine.name} - {routine.sets} sets × {routine.reps} reps
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="bg-card/90 backdrop-blur-sm border border-border p-6">
              <h2 className="text-2xl font-bold mb-4 text-primary">Your Diet Plan</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold mb-2">Daily Calories</h3>
                  <p className="text-muted-foreground">
                    {generatedPlan.dietPlan.dailyCalories || "Not specified"}
                  </p>
                </div>
                {generatedPlan.dietPlan.meals?.map((meal: any, idx: number) => (
                  <div key={idx} className="border-t border-border pt-4">
                    <h3 className="text-lg font-semibold mb-2">{meal.name}</h3>
                    <ul className="list-disc list-inside space-y-1">
                      {meal.foods?.map((food: string, fidx: number) => (
                        <li key={fidx} className="text-muted-foreground">{food}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Card>

            <div className="flex gap-4">
              <Button
                onClick={() => router.push("/profile")}
                className="flex-1"
              >
                View in Profile
              </Button>
              <Button
                onClick={() => setGeneratedPlan(null)}
                variant="outline"
                className="flex-1"
              >
                Generate Another
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GeneratePlanPage;
