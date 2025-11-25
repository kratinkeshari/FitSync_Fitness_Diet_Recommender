"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { vapi } from "@/lib/vapi";
import { useUser } from "@clerk/nextjs";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Toast from "@/components/Toast";

const GenerateProgramPage = () => {
  const [callActive, setCallActive] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [messages, setMessages] = useState<any[]>([]);
  const [callEnded, setCallEnded] = useState(false);
  const [toast, setToast] = useState<{ message: string; type?: "error" | "info" } | null>(null);

  const { user } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const onAIPage = pathname?.startsWith("/generate-program");
  const onFormPage = pathname?.startsWith("/generate-plan");

  const messageContainerRef = useRef<HTMLDivElement>(null);

  // SOLUTION to get rid of "Meeting has ended" error
  useEffect(() => {
    const originalError = console.error;
    // override console.error to ignore "Meeting has ended" errors
    // NOTE: be defensive — console.error may be called with Error objects or
    // non-string values, so coerce to string before using `includes`.
    console.error = function (msg, ...args) {
      try {
        const msgText =
          typeof msg === "string"
            ? msg
            : msg && typeof (msg as any).message === "string"
            ? (msg as any).message
            : String(msg);

        const arg0 = args && args.length > 0 ? args[0] : undefined;
        const arg0Text =
          typeof arg0 === "string"
            ? arg0
            : arg0 && typeof (arg0 as any).message === "string"
            ? (arg0 as any).message
            : arg0 !== undefined
            ? String(arg0)
            : "";

        if (
          (msgText && msgText.includes("Meeting has ended")) ||
          (arg0Text && arg0Text.includes("Meeting has ended"))
        ) {
          console.log("Ignoring known error: Meeting has ended");
          return; // don't pass to original handler
        }
      } catch (e) {
        // If anything goes wrong while inspecting the error, fall through
        // and forward to the original console.error below.
      }

      // pass all other errors to the original handler
      return originalError.call(console, msg, ...args);
    };

    // restore original handler on unmount
    return () => {
      console.error = originalError;
    };
  }, []);

  // auto-scroll messages
  useEffect(() => {
    if (messageContainerRef.current) {
      messageContainerRef.current.scrollTop = messageContainerRef.current.scrollHeight;
    }
  }, [messages]);

  // navigate user to profile page after the call ends
  useEffect(() => {
    if (callEnded) {
      const redirectTimer = setTimeout(() => {
        router.push("/profile");
      }, 1500);

      return () => clearTimeout(redirectTimer);
    }
  }, [callEnded, router]);

  // setup event listeners for vapi
  useEffect(() => {
    const handleCallStart = () => {
      console.log("Call started");
      setConnecting(false);
      setCallActive(true);
      setCallEnded(false);
    };

    const handleCallEnd = () => {
      console.log("Call ended");
      setCallActive(false);
      setConnecting(false);
      setIsSpeaking(false);
      setCallEnded(true);
    };

    const handleSpeechStart = () => {
      console.log("AI started Speaking");
      setIsSpeaking(true);
    };

    const handleSpeechEnd = () => {
      console.log("AI stopped Speaking");
      setIsSpeaking(false);
    };
    const handleMessage = (message: any) => {
      if (message.type === "transcript" && message.transcriptType === "final") {
        const newMessage = { content: message.transcript, role: message.role };
        setMessages((prev) => [...prev, newMessage]);
      }
    };

    const handleError = (error: any) => {
      console.log("Vapi Error", error);
      setConnecting(false);
      setCallActive(false);
    };

    vapi
      .on("call-start", handleCallStart)
      .on("call-end", handleCallEnd)
      .on("speech-start", handleSpeechStart)
      .on("speech-end", handleSpeechEnd)
      .on("message", handleMessage)
      .on("error", handleError);

    // cleanup event listeners on unmount
    return () => {
      vapi
        .off("call-start", handleCallStart)
        .off("call-end", handleCallEnd)
        .off("speech-start", handleSpeechStart)
        .off("speech-end", handleSpeechEnd)
        .off("message", handleMessage)
        .off("error", handleError);
    };
  }, []);

  const toggleCall = async () => {
    if (callActive) vapi.stop();
    else {
      try {
        setConnecting(true);
        setMessages([]);
        setCallEnded(false);

        const assistantId = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID;
        const apiKeyPresent = !!process.env.NEXT_PUBLIC_VAPI_API_KEY;

        // Validate presence of required env vars on the client at runtime
        if (!assistantId || !apiKeyPresent) {
          const missing = [];
          if (!assistantId) missing.push("NEXT_PUBLIC_VAPI_ASSISTANT_ID");
          if (!apiKeyPresent) missing.push("NEXT_PUBLIC_VAPI_API_KEY");
          const msg = `Missing required VAPI config: ${missing.join(", ")}`;
          console.error(msg);
          setMessages((prev) => [
            ...prev,
            { role: "system", content: `Error starting call: ${msg}` },
          ]);
          setToast({ message: msg, type: "error" });
          setConnecting(false);
          return;
        }

        const fullName = user?.firstName
          ? `${user.firstName} ${user.lastName || ""}`.trim()
          : "There";

        // Normalize payload to avoid sending undefined/null values which often
        // cause 400 responses from strict API validations
        const variableValues: Record<string, string> = {
          full_name: String(fullName),
          user_id: String(user?.id ?? "unknown_user"),
        };

        console.log("VAPI start: assistantId=", assistantId);
        console.log("VAPI start: apiKeyPresent=", apiKeyPresent);
        console.log("VAPI start payload:", variableValues);

        // First param is assistantId (string), second is assistantOverrides
        await vapi.start(assistantId, {
          variableValues,
        });
      } catch (error) {
        console.log("Failed to start call", error);
        let errorText = "Failed to start call";
        let suggestion = "";

        // VAPI SDK throws a Response object with an `error` property containing the parsed JSON
        try {
          if (error && typeof error === "object" && "error" in error) {
            const errData = (error as any).error;
            if (errData && errData.message) {
              errorText = errData.message;
            } else if (errData && typeof errData === "string") {
              errorText = errData;
            }
          } else if (error && typeof error === "object" && "message" in error) {
            errorText = (error as any).message;
          } else {
            errorText = String(error);
          }
        } catch (e) {
          console.error("Failed to extract error details", e);
          errorText = String(error);
        }

        console.error("VAPI error:", errorText);

        // Provide actionable guidance based on the error
        const lc = errorText.toLowerCase();
        if (lc.includes("assistantid") || lc.includes("does not exist") || lc.includes("couldn't get assistant")) {
          suggestion =
            "The workflow/assistant ID in NEXT_PUBLIC_VAPI_WORKFLOW_ID doesn't exist. Please create a new assistant in your VAPI dashboard, update .env.local with the correct ID, and restart your dev server.";
        } else if (lc.includes("unauthorized") || lc.includes("invalid api key")) {
          suggestion =
            "Check NEXT_PUBLIC_VAPI_API_KEY in .env.local and restart the dev server.";
        }

        setMessages((prev) => [
          ...prev,
          { role: "system", content: `Error: ${errorText}${suggestion ? "\n\n" + suggestion : ""}` },
        ]);

        setToast({ 
          message: suggestion || errorText, 
          type: "error" 
        });

        setConnecting(false);
      }
    }
  };

  // Auto-hide toast after a short delay
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="flex flex-col min-h-screen text-foreground overflow-hidden  pb-6 pt-24">
      <div className="container mx-auto px-4 h-full max-w-5xl">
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
          <h1 className="text-3xl font-bold font-mono">
            <span>Generate Your </span>
            <span className="text-primary uppercase">Fitness Program</span>
          </h1>
          <p className="text-muted-foreground mt-2">
            Have a voice conversation with our AI assistant to create your personalized plan
          </p>
        </div>

        {/* VIDEO CALL AREA */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* AI ASSISTANT CARD */}
          <Card className="bg-card/90 backdrop-blur-sm border border-border overflow-hidden relative">
            <div className="aspect-video flex flex-col items-center justify-center p-6 relative">
              {/* AI VOICE ANIMATION */}
              <div
                className={`absolute inset-0 ${
                  isSpeaking ? "opacity-30" : "opacity-0"
                } transition-opacity duration-300`}
              >
                {/* Voice wave animation when speaking */}
                <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 flex justify-center items-center h-20">
                  {[...Array(5)].map((_, i) => (
                    <div
                      key={i}
                      className={`mx-1 h-16 w-1 bg-primary rounded-full ${
                        isSpeaking ? "animate-sound-wave" : ""
                      }`}
                      style={{
                        animationDelay: `${i * 0.1}s`,
                        height: isSpeaking ? `${Math.random() * 50 + 20}%` : "5%",
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* AI IMAGE */}
              <div className="relative size-32 mb-4">
                <div
                  className={`absolute inset-0 bg-primary opacity-10 rounded-full blur-lg ${
                    isSpeaking ? "animate-pulse" : ""
                  }`}
                />

                <div className="relative w-full h-full rounded-full bg-card flex items-center justify-center border border-border overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-b from-primary/10 to-secondary/10"></div>
                  <img
                    src="/ai-avatar.png"
                    alt="AI Assistant"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <h2 className="text-xl font-bold text-foreground">FitSync AI</h2>
              <p className="text-sm text-muted-foreground mt-1">Fitness & Diet Coach</p>

              {/* SPEAKING INDICATOR */}

              <div
                className={`mt-4 flex items-center gap-2 px-3 py-1 rounded-full bg-card border border-border ${
                  isSpeaking ? "border-primary" : ""
                }`}
              >
                <div
                  className={`w-2 h-2 rounded-full ${
                    isSpeaking ? "bg-primary animate-pulse" : "bg-muted"
                  }`}
                />

                <span className="text-xs text-muted-foreground">
                  {isSpeaking
                    ? "Speaking..."
                    : callActive
                      ? "Listening..."
                      : callEnded
                        ? "Redirecting to profile..."
                        : "Waiting..."}
                </span>
              </div>
            </div>
          </Card>

          {/* USER CARD */}
          <Card className={`bg-card/90 backdrop-blur-sm border overflow-hidden relative`}>
            <div className="aspect-video flex flex-col items-center justify-center p-6 relative">
              {/* User Image */}
              <div className="relative size-32 mb-4">
                <img
                  src={user?.imageUrl}
                  alt="User"
                  // ADD THIS "size-full" class to make it rounded on all images
                  className="size-full object-cover rounded-full"
                />
              </div>

              <h2 className="text-xl font-bold text-foreground">You</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {user ? (user.firstName + " " + (user.lastName || "")).trim() : "Guest"}
              </p>

              {/* User Ready Text */}
              <div className={`mt-4 flex items-center gap-2 px-3 py-1 rounded-full bg-card border`}>
                <div className={`w-2 h-2 rounded-full bg-muted`} />
                <span className="text-xs text-muted-foreground">Ready</span>
              </div>
            </div>
          </Card>
        </div>

        {/* MESSAGE COINTER  */}
        {messages.length > 0 && (
          <div
            ref={messageContainerRef}
            className="w-full bg-card/90 backdrop-blur-sm border border-border rounded-xl p-4 mb-8 h-64 overflow-y-auto transition-all duration-300 scroll-smooth"
          >
            <div className="space-y-3">
              {messages.map((msg, index) => (
                <div key={index} className="message-item animate-fadeIn">
                  <div className="font-semibold text-xs text-muted-foreground mb-1">
                    {msg.role === "assistant" ? "FitSync AI" : "You"}:
                  </div>
                  <p className="text-foreground">{msg.content}</p>
                </div>
              ))}

              {callEnded && (
                <div className="message-item animate-fadeIn">
                  <div className="font-semibold text-xs text-primary mb-1">System:</div>
                  <p className="text-foreground">
                    Your fitness program has been created! Redirecting to your profile...
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CALL CONTROLS */}
        <div className="w-full flex justify-center gap-4">
          <Button
            className={`w-40 text-xl rounded-3xl ${
              callActive
                ? "bg-destructive hover:bg-destructive/90"
                : callEnded
                  ? "bg-green-600 hover:bg-green-700"
                  : "bg-primary hover:bg-primary/90"
            } text-white relative`}
            onClick={toggleCall}
            disabled={connecting || callEnded}
          >
            {connecting && (
              <span className="absolute inset-0 rounded-full animate-ping bg-primary/50 opacity-75"></span>
            )}

            <span>
              {callActive
                ? "End Call"
                : connecting
                  ? "Connecting..."
                  : callEnded
                    ? "View Profile"
                    : "Start Call"}
            </span>
          </Button>
        </div>
      </div>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};
export default GenerateProgramPage;
