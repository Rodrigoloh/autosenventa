import { cva, type VariantProps } from "class-variance-authority";
import { focusRing } from "./styles";

// Sin "use client": los componentes de servidor pueden dar estilo de botón a un <Link>.
export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 rounded-full border text-center text-cuerpo font-medium",
    "transition-[color,background-color,border-color] duration-200 disabled:cursor-not-allowed disabled:opacity-50",
    "aria-disabled:cursor-wait [&_svg]:size-5 [&_svg]:shrink-0",
    focusRing,
  ],
  {
    variants: {
      variant: {
        primary: "border-transparent bg-hueso text-noche hover:bg-hueso/90",
        // Solo para un llamado secundario por página. El principal es `primary`.
        accent: "border-transparent bg-acento text-noche hover:bg-acento/90",
        // Solo texto, sin contorno (acordado en móvil). El subrayado aparece al pasar el mouse.
        secondary: "border-transparent text-hueso underline-offset-6 hover:underline",
        ghost: "border-transparent text-hueso underline-offset-6 hover:underline",
        // Destructivo: texto en rojo cálido apagado, solo para acciones destructivas.
        danger: "border-transparent text-peligro underline-offset-6 hover:underline",
      },
      size: {
        md: "min-h-11 px-5 py-2",
        lg: "min-h-13 px-7 py-3",
        icon: "size-11 p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonVariants = VariantProps<typeof buttonVariants>;
