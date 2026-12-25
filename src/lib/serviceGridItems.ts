import type { LucideIcon } from "lucide-react";
import {
  Calendar,
  Newspaper,
  Users,
  UserRound,
  MessageCircle,
  Image as ImageIcon,
  FileText,
  Lightbulb,
  Heart,
  GraduationCap,
  Trophy,
  Medal,
  BookOpen,
  HandCoins,
  Briefcase,
  ClipboardList,
} from "lucide-react";

export type ServiceCategory = "people" | "community" | "growth" | "support";

export const SERVICE_CATEGORIES: { id: ServiceCategory; title: string; color: string }[] = [
  { id: "people", title: "People", color: "bg-primary/10 text-primary" },
  { id: "community", title: "Community", color: "bg-secondary/20 text-secondary-foreground" },
  { id: "growth", title: "Learn and grow", color: "bg-accent/15 text-accent" },
  { id: "support", title: "Give and support", color: "bg-success/15 text-success" },
];

/** All app shortcuts shown on Dashboard and Services page */
export interface ServiceGridItem {
  to: string;
  icon: LucideIcon;
  label: string;
  color: string;
  category: ServiceCategory;
  hint: string;
}

const C = (id: ServiceCategory) => SERVICE_CATEGORIES.find((c) => c.id === id)!.color;

export const SERVICE_GRID_ITEMS: ServiceGridItem[] = [
  { to: "/find-members", icon: UserRound, label: "Find people", hint: "Search members", category: "people", color: C("people") },
  { to: "/directory", icon: Users, label: "Directory", hint: "Member listing", category: "people", color: C("people") },
  { to: "/matrimony", icon: Heart, label: "Matrimony", hint: "Find matches", category: "people", color: C("people") },
  { to: "/chat", icon: MessageCircle, label: "Chat", hint: "Message members", category: "people", color: C("people") },
  { to: "/news", icon: Newspaper, label: "News", hint: "Latest updates", category: "community", color: C("community") },
  { to: "/events", icon: Calendar, label: "Events", hint: "What is on", category: "community", color: C("community") },
  { to: "/gallery", icon: ImageIcon, label: "Gallery", hint: "Photos and albums", category: "community", color: C("community") },
  { to: "/history", icon: BookOpen, label: "Samaj History", hint: "Our story", category: "community", color: C("community") },
  { to: "/documents", icon: FileText, label: "Documents", hint: "Forms and notices", category: "community", color: C("community") },
  { to: "/exams", icon: GraduationCap, label: "Exams", hint: "Exam info", category: "growth", color: C("growth") },
  { to: "/achievements?tab=mine", icon: Medal, label: "My achievements", hint: "Your wins", category: "growth", color: C("growth") },
  { to: "/achievements/new", icon: Trophy, label: "Add achievement", hint: "Share a win", category: "growth", color: C("growth") },
  { to: "/business", icon: Briefcase, label: "Business", hint: "Member businesses", category: "growth", color: C("growth") },
  { to: "/jobs", icon: ClipboardList, label: "Jobs", hint: "Open roles", category: "growth", color: C("growth") },
  { to: "/donate", icon: HandCoins, label: "Donate", hint: "Support the Samaj", category: "support", color: C("support") },
  { to: "/suggestions", icon: Lightbulb, label: "Ideas", hint: "Share suggestions", category: "support", color: C("support") },
];
