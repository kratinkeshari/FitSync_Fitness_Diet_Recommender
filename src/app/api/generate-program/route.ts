import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../convex/_generated/api";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

// Helper: primitive plan via external ML backend (KNN classifier)
async function generatePrimitivePlan(
  gender: string,
  goal: string,
  bmi_category: string
): Promise<{ predicted_meal: string; predicted_exercise: string }> {
  try {
    const res = await fetch("https://ml-backend-qw8u.onrender.com/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gender, goal, bmi_category }),
    });
    if (!res.ok) {
      console.error("Primitive plan fetch failed", res.status, await res.text());
      return { predicted_meal: "", predicted_exercise: "" };
    }
    const data = await res.json();
    return {
      predicted_meal: data.predicted_meal || "",
      predicted_exercise: data.predicted_exercise || "",
    };
  } catch (err) {
    console.error("Primitive plan error", err);
    return { predicted_meal: "", predicted_exercise: "" };
  }
}

// validate and fix workout plan to ensure it has proper numeric types
function validateWorkoutPlan(plan: any) {
  const validatedPlan = {
    schedule: plan.schedule,
    exercises: plan.exercises.map((exercise: any) => ({
      day: exercise.day,
      routines: exercise.routines.map((routine: any) => ({
        name: routine.name,
        sets: typeof routine.sets === "number" ? routine.sets : parseInt(routine.sets) || 1,
        reps: typeof routine.reps === "number" ? routine.reps : parseInt(routine.reps) || 10,
      })),
    })),
  };
  return validatedPlan;
}

// validate diet plan to ensure it strictly follows schema
function validateDietPlan(plan: any) {
  // only keep the fields we want
  const validatedPlan = {
    dailyCalories: plan.dailyCalories,
    meals: plan.meals.map((meal: any) => ({
      name: meal.name,
      foods: meal.foods,
    })),
  };
  return validatedPlan;
}

export async function POST(req: NextRequest) {
  console.log("🚀 /api/generate-program endpoint hit!");

  try {
    // Check if GEMINI_API_KEY is set
    if (!process.env.GEMINI_API_KEY) {
      console.error("❌ GEMINI_API_KEY is not set in environment variables");
      return NextResponse.json(
        {
          success: false,
          error: "GEMINI_API_KEY is not configured. Please add it to your .env.local file.",
        },
        { status: 500 }
      );
    }

    const payload = await req.json();

    const {
      user_id,
      age,
      height,
      weight,
      injuries,
      workout_days,
      fitness_goal,
      fitness_level,
      dietary_restrictions,
      gender,
      dietary_preference,
      country,
      injury,
      medical_condition,
      workoutEnvironment
    } = payload;

    console.log("✅ Payload received:", payload);

    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-001",
      generationConfig: {
        temperature: 0.4, // lower temperature for more predictable outputs
        topP: 0.9,
        responseMimeType: "application/json",
      },
    });

    // Derive BMI category server-side (height like "175cm" or "70inches"; weight like "70kg" or "180pound")
    const heightMatch = /([0-9]*\.?[0-9]+)(cm|inches)/i.exec(height || "");
    const weightMatch = /([0-9]*\.?[0-9]+)(kg|pound)/i.exec(weight || "");
    let bmi_category = "unknown";
    if (heightMatch && weightMatch) {
      const hVal = parseFloat(heightMatch[1]);
      const hUnit = heightMatch[2].toLowerCase();
      const wVal = parseFloat(weightMatch[1]);
      const wUnit = weightMatch[2].toLowerCase();
      const heightMeters = hUnit === "cm" ? hVal / 100 : hUnit === "inches" ? hVal * 0.0254 : hVal;
      const weightKg = wUnit === "kg" ? wVal : wUnit === "pound" ? wVal * 0.453592 : wVal;
      const bmi = weightKg / (heightMeters * heightMeters);
      if (bmi < 18.5) bmi_category = "underweight";
      else if (bmi < 25) bmi_category = "normal";
      else if (bmi < 30) bmi_category = "overweight";
      else bmi_category = "obesity";
      console.log("Computed BMI category:", bmi_category, "BMI value:", bmi.toFixed(2));
    }

    // Fetch primitive plan from KNN classifier
    const primitivePlan = await generatePrimitivePlan(gender, fitness_goal, bmi_category);
    console.log("Primitive plan:", primitivePlan);

    // Build workout-relevant description (exclude diet fields; include dynamic extras)
    const injuryFieldValue = (typeof injuries === "string" && injuries.trim())
      ? injuries
      : (typeof injury === "string" && injury.trim())
        ? injury
        : "none";
    const dietKeys = new Set(["dietary_restrictions", "dietary_preference", "country"]);
    const includedKeys = new Set([
      "user_id",
      "age",
      "height",
      "weight",
      "injuries",
      "injury",
      "workout_days",
      "fitness_goal",
      "fitness_level",
      "gender",
      "medical_condition",
      "workoutEnvironment",
    ]);
    const dynamicExtras: string[] = [];
    Object.entries(payload).forEach(([key, value]) => {
      if (dietKeys.has(key)) return;
      if (includedKeys.has(key)) return;
      if (value === undefined || value === null) return;
      if (typeof value === "string" && value.trim() === "") return;
      const printable = typeof value === "object" ? JSON.stringify(value) : String(value);
      dynamicExtras.push(`${key}: ${printable}`);
    });
    const dynamicExtrasBlock = dynamicExtras.length ? `\n      ${dynamicExtras.join("\n      ")}` : "";

    const workoutPrompt = `You are an experienced fitness coach creating a personalized workout plan based on:
      User ID: ${user_id}
      Age: ${age}
      Height: ${height}
      Weight: ${weight}
      Injuries or limitations: ${injuryFieldValue}
      Available days for workout: ${workout_days}
      Fitness goal: ${fitness_goal}
      Fitness level: ${fitness_level}
      Gender: ${gender}
      Medical condition: ${medical_condition}${dynamicExtrasBlock}
      Workout environment: ${workoutEnvironment}${dynamicExtrasBlock}
      Primitive model suggested exercise pattern: ${primitivePlan.predicted_exercise}
      
      YOUR NON-NEGOTIABLE RULES:
      1. Exercises must ALWAYS be doable considering the user's injuries, medical conditions and fitness level.
      2. Exercises must ALWAYS follow the primitive model’s suggested exercise pattern as the base reference.
      3. Exercises must be strictly based on the workout environment (Home or Gym). Only suggest exercises that can realistically be performed in the selected environment.
      4. Do NOT change anything unrelated to these two safety/suitability rules.
      5. All changes should reflect the behavior of a certified professional coach.

      As a professional coach:
      - Consider muscle group splits to avoid overtraining the same muscles on consecutive days
      - Design exercises that match the fitness level and account for any injuries
      - Structure the workouts to specifically target the user's fitness goal
      
      CRITICAL SCHEMA INSTRUCTIONS:
      - Your output MUST contain ONLY the fields specified below, NO ADDITIONAL FIELDS
      - "sets" and "reps" MUST ALWAYS be NUMBERS, never strings
      - For example: "sets": 3, "reps": 10
      - Do NOT use text like "reps": "As many as possible" or "reps": "To failure"
      - Instead use specific numbers like "reps": 12 or "reps": 15
      - For cardio, use "sets": 1, "reps": 1 or another appropriate number
      - NEVER include strings for numerical fields
      - NEVER add extra fields not shown in the example below
      
      Return a JSON object with this EXACT structure:
      {
        "schedule": ["Monday", "Wednesday", "Friday"],
        "exercises": [
          {
            "day": "Monday",
            "routines": [
              {
                "name": "Exercise Name",
                "sets": 3,
                "reps": 10
              }
            ]
          }
        ]
      }
      
      DO NOT add any fields that are not in this example. Your response must be a valid JSON object with no additional text.`;

    const workoutResult = await model.generateContent(workoutPrompt);
    const workoutPlanText = workoutResult.response.text();

    // VALIDATE THE INPUT COMING FROM AI
    let workoutPlan = JSON.parse(workoutPlanText);
    workoutPlan = validateWorkoutPlan(workoutPlan);

    // Build diet-relevant description (exclude workout fields; include dynamic diet extras)
    const dietFieldValue = (typeof dietary_restrictions === "string" && dietary_restrictions.trim())
      ? dietary_restrictions
      : (typeof dietary_preference === "string" && dietary_preference.trim())
        ? dietary_preference
        : "none";
    const workoutKeys = new Set(["injuries", "injury", "workout_days", "fitness_level"]);
    const dietIncludedKeys = new Set([
      "user_id",
      "age",
      "height",
      "weight",
      "fitness_goal",
      "dietary_restrictions",
      "dietary_preference",
      "medical_condition",
      "gender",
      "country",
    ]);
    const dietExtras: string[] = [];
    Object.entries(payload).forEach(([key, value]) => {
      if (workoutKeys.has(key)) return; // ignore workout-related
      if (dietIncludedKeys.has(key)) return; // avoid duplicates of primary fields
      if (value === undefined || value === null) return;
      if (typeof value === "string" && value.trim() === "") return;
      const printable = typeof value === "object" ? JSON.stringify(value) : String(value);
      dietExtras.push(`${key}: ${printable}`);
    });
    const dietExtrasBlock = dietExtras.length ? `\n        ${dietExtras.join("\n        ")}` : "";

    const dietPrompt = `You are an experienced nutrition coach creating a personalized diet plan based on:
        User ID: ${user_id}
        Age: ${age}
        Height: ${height}
        Weight: ${weight}
        Fitness goal: ${fitness_goal}
        Dietary restrictions/preference: ${dietFieldValue}
        Medical condition: ${medical_condition}
        Gender: ${gender}
        Country: ${country}${dietExtrasBlock}
        Primitive model suggested diet pattern: ${primitivePlan.predicted_meal}

        NON-NEGOTIABLE RULES (strict):
        1. All dietary suggestions MUST be country- or region-specific, respecting the user's local food culture and availability.
        2. Medical condition restrictions are absolutely non-negotiable — avoid ANY food that can trigger complications or allergic reactions.
        3. The primitive model’s suggested meal MUST be used as the base reference. Adjust for safety, restrictions, and personalization.
        4. Add precision only for personalization. Do NOT expand scope beyond the given inputs.
        
        As a professional nutrition coach:
        - Calculate appropriate daily calorie intake based on the person's stats and goals
        - Create a balanced meal plan with proper macronutrient distribution
        - Include a variety of nutrient-dense foods while respecting dietary restrictions
        - Consider meal timing around workouts for optimal performance and recovery
        
        CRITICAL SCHEMA INSTRUCTIONS:
        - Your output MUST contain ONLY the fields specified below, NO ADDITIONAL FIELDS
        - "dailyCalories" MUST be a NUMBER, not a string
        - DO NOT add fields like "supplements", "macros", "notes", or ANYTHING else
        - ONLY include the EXACT fields shown in the example below
        - Each meal should include ONLY a "name" and "foods" array

        Return a JSON object with this EXACT structure and no other fields:
        {
          "dailyCalories": 2000,
          "meals": [
            {
              "name": "Breakfast",
              "foods": ["Oatmeal with berries", "Greek yogurt", "Black coffee"]
            },
            {
              "name": "Lunch",
              "foods": ["Grilled chicken salad", "Whole grain bread", "Water"]
            }
          ]
        }
        
        DO NOT add any fields that are not in this example. Your response must be a valid JSON object with no additional text.`;

    const dietResult = await model.generateContent(dietPrompt);
    const dietPlanText = dietResult.response.text();

    // VALIDATE THE INPUT COMING FROM AI
    let dietPlan = JSON.parse(dietPlanText);
    dietPlan = validateDietPlan(dietPlan);

    // Save to Convex database
    const userId = user_id; // Map user_id to userId for Convex mutation
    const planName = `${fitness_goal} Plan - ${new Date().toLocaleDateString()}`;
    
    console.log("💾 Saving plan to database for user:", userId);
    
    const planId = await convex.mutation(api.plans.createPlan, {
      userId,
      name: planName,
      workoutPlan,
      dietPlan,
      isActive: true,
    });

    console.log("✅ Plan saved successfully with ID:", planId);

    return NextResponse.json(
      {
        success: true,
        data: {
          planId,
          workoutPlan,
          dietPlan,
        },
      },
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error generating fitness plan:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      },
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
