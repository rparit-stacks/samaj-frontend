import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Phone, MessageCircle, Clock, MapPin, AlertTriangle } from "lucide-react";

interface EmergencyCardProps {
  id: string;
  title: string;
  description: string;
  location: string;
  contact: string;
  postedAt: string;
  isActive?: boolean;
  variant?: "default" | "banner";
  phoneNumber?: string | null;
  whatsappNumber?: string | null;
}

export function EmergencyCard({
  id,
  title,
  description,
  location,
  contact,
  postedAt,
  isActive = true,
  variant = "default",
  phoneNumber,
  whatsappNumber,
}: EmergencyCardProps) {
  if (variant === "banner") {
    return (
      <div className={cn(
        "rounded-2xl p-4 border",
        isActive
          ? "bg-emergency/10 border-emergency/50 border-l-4 border-l-emergency"
          : "bg-muted border-border"
      )}>
        <div className="flex items-start gap-3">
          <div className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            isActive ? "bg-emergency text-emergency-foreground" : "bg-muted-foreground/20 text-muted-foreground"
          )}>
            <AlertTriangle className="h-5 w-5" aria-hidden />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className={cn(
              "font-semibold leading-snug line-clamp-2",
              isActive ? "text-foreground" : "text-muted-foreground"
            )}>
              {title}
            </h3>
            <p className="text-sm text-foreground/80 mt-1 line-clamp-2">{description}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
              <span className="flex min-w-0 items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="truncate">{location}</span>
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {postedAt}
              </span>
            </div>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            {phoneNumber && (
              <Button size="sm" variant={isActive ? "destructive" : "outline"} className="press min-h-[44px]" asChild>
                <a href={`tel:${phoneNumber}`}>
                  <Phone className="h-4 w-4 mr-1" aria-hidden />
                  Call
                </a>
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn(
      "rounded-2xl overflow-hidden border shadow-card",
      isActive
        ? "bg-card border-emergency/50"
        : "bg-card border-border"
    )}>
      <div className={cn(
        "px-4 py-2 flex items-center gap-2",
        isActive ? "bg-emergency text-emergency-foreground" : "bg-muted text-muted-foreground"
      )}>
        <AlertTriangle className="h-4 w-4" aria-hidden />
        <span className="text-sm font-semibold">
          {isActive ? "Active Emergency" : "Resolved"}
        </span>
        <span className="text-xs ml-auto opacity-90">{postedAt}</span>
      </div>
      
      <div className="p-4">
        <h3 className="font-semibold text-lg leading-snug">{title}</h3>
        <p className="text-sm text-foreground/80 mt-2 leading-relaxed">{description}</p>
        
        <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden />
          <span>{location}</span>
        </div>

        {isActive && (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            {phoneNumber && (
              <Button className="press min-h-[48px] flex-1 bg-emergency text-emergency-foreground hover:bg-emergency/90" asChild>
                <a href={`tel:${phoneNumber}`}>
                  <Phone className="h-4 w-4 mr-2" aria-hidden />
                  Call Now
                </a>
              </Button>
            )}
            {whatsappNumber && (
              <Button
                variant="outline"
                className="press min-h-[48px] flex-1 border-emergency/60 text-emergency hover:bg-emergency/10"
                asChild
              >
                <a
                  href={`https://wa.me/${whatsappNumber.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
                    `Hi, I saw your emergency request on the dashboard.\nI want to help you.\nEmergency ID: ${id}`,
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle className="h-4 w-4 mr-2" aria-hidden />
                  WhatsApp
                </a>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
