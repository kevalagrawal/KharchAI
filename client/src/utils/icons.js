import { createElement } from 'react';
import {
  Baby,
  Book,
  Briefcase,
  Building,
  Car,
  CircleDollarSign,
  Clapperboard,
  Coffee,
  Dog,
  Dumbbell,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  Music,
  PiggyBank,
  Plane,
  Repeat,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react';

/** Category icon names stored in the database → Lucide components. */
export const CATEGORY_ICONS = {
  utensils: Utensils,
  car: Car,
  'shopping-bag': ShoppingBag,
  clapperboard: Clapperboard,
  'heart-pulse': HeartPulse,
  'graduation-cap': GraduationCap,
  home: House,
  zap: Zap,
  plane: Plane,
  sparkles: Sparkles,
  repeat: Repeat,
  tag: Tag,
  briefcase: Briefcase,
  laptop: Laptop,
  building: Building,
  'trending-up': TrendingUp,
  gift: Gift,
  'circle-dollar-sign': CircleDollarSign,
  coffee: Coffee,
  'shopping-cart': ShoppingCart,
  fuel: Fuel,
  dumbbell: Dumbbell,
  music: Music,
  'gamepad-2': Gamepad2,
  smartphone: Smartphone,
  wifi: Wifi,
  shirt: Shirt,
  baby: Baby,
  dog: Dog,
  book: Book,
  wrench: Wrench,
  landmark: Landmark,
  'piggy-bank': PiggyBank,
};

export const ICON_NAMES = Object.keys(CATEGORY_ICONS);

export function getCategoryIcon(name) {
  return CATEGORY_ICONS[name] ?? Tag;
}

/** Renders a category icon by its stored name (stable component, no per-render component creation). */
export function CategoryGlyph({ name, ...props }) {
  return createElement(getCategoryIcon(name), props);
}
