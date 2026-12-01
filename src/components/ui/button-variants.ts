import { cva, type VariantProps } from "class-variance-authority";
import { focusRing } from "./styles";

// Sin "use client": los componentes de servidor pueden dar estilo de botón a un <Link>.
export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 rounded-control border text-center text-cuerpo font-semibold",
    "transition-[color,background-color,border-color] duration-150 disabled:cursor-not-allowed disabled:opacity-50",
    "aria-disabled:cursor-wait [&_svg]:size-5 [&_svg]:shrink-0",
    focusRing,
  ],
  {
    variants: {
      variant: {
        primary: "border-senal bg-senal text-white hover:border-senal-fuerte hover:bg-senal-fuerte",
        secondary: "border-borde bg-superficie text-tinta hover:border-tinta hover:bg-fondo",
        ghost: "border-transparent text-current underline-offset-4 hover:underline",
        danger: "border-peligro bg-superficie text-peligro hover:bg-peligro hover:text-white",
        inverse: "border-niebla bg-tinta text-white hover:border-white hover:bg-tinta-elevada",
      },
      size: {
        md: "min-h-11 px-4 py-2",
        lg: "min-h-13 px-6 py-3",
        icon: "size-11 p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonVariants = VariantProps<typeof buttonVariants>;
