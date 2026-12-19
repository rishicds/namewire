/**
 * The namewire design system. Tokens and themes live in tokens.css; these are the components.
 * Every component reads color only through semantic tokens, so all themes and modes work.
 * The Orbit header and hero styles are in orbit.module.css.
 */

export { cn } from './cn'
export { Badge, type BadgeProps, type BadgeTone } from './components/badge'
export {
  Button,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
  buttonStyles,
} from './components/button'
export { Card, type CardProps } from './components/card'
export { CodeBlock, type CodeBlockProps } from './components/code-block'
export { CopyButton, type CopyButtonProps } from './components/copy-button'
export { Field, type FieldProps, Input, type InputProps, Textarea } from './components/input'
export { Kbd } from './components/kbd'
export { Lottie, type LottieProps } from './components/lottie'
export { type StepItem, Steps, type StepsProps } from './components/steps'
export { type TabItem, Tabs, type TabsProps } from './components/tabs'
export { Terminal, type TerminalProps } from './components/terminal'
export { AccentPicker, ModeToggle, ThemeSwitcher } from './components/theme-switcher'
export { DEFAULT_THEME, type Mode, THEMES, type ThemeId } from './theme'
export { useInView } from './use-in-view'
