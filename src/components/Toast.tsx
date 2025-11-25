import React from "react";

type ToastProps = {
  message: string;
  type?: "error" | "info";
  onClose?: () => void;
};

const Toast: React.FC<ToastProps> = ({ message, type = "info", onClose }) => {
  const bgClass = type === "error" ? "bg-red-600" : "bg-gray-800";

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <div
        className={`${bgClass} text-white px-4 py-3 rounded-lg shadow-lg max-w-sm w-full flex items-start gap-3`}
        role="alert"
      >
        <div className="flex-1 text-sm">
          <div className="font-semibold">{type === "error" ? "Error" : "Notice"}</div>
          <div className="mt-1 break-words">{message}</div>
        </div>

        <button
          onClick={onClose}
          aria-label="Close"
          className="text-white opacity-90 hover:opacity-100 ml-2"
        >
          ×
        </button>
      </div>
    </div>
  );
};

export default Toast;
