export const Button: React.FC<{
  children?: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
  onClick?: () => void;
}> = ({ variant = "secondary", size = "md", className, onClick, children }) => {
  const baseClasses = "inline-flex items-center justify-center rounded border border-transparent px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none";

  const variantClasses = {
    primary: "bg-primary text-white hover:bg-primary-hover",
    secondary: "bg-white text-gray-700 border-gray-300 hover:bg-gray-50",
    ghost: "bg-transparent text-primary hover:bg-primary hover:text-white",
  };

  const sizeClasses = {
    sm: "text-xs px-3 py-1",
    md: "text-sm px-4 py-2",
    lg: "text-base px-6 py-3",
  };

  return (
    <button
      className={[
        baseClasses,
        variantClasses[variant],
        sizeClasses[size],
        className,
      ].join(" ")}
      onClick={onClick}
      disabled={!onClick}
    >
      {children}
    </button>
  );
};
