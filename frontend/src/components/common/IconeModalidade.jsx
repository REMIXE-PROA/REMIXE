import {
  Video,
  Presentation,
  FileText,
  Headphones,
  BookOpen,
  Bot,
  Sparkles,
} from "lucide-react";

const MAPA_ICON_COMPONENTES = {
  VIDEO: Video,
  APRESENTACAO: Presentation,
  RESUMO_PDF: FileText,
  AUDIO: Headphones,
  DOCUMENTACAO: BookOpen,
  TUTOR_IA: Bot,
  EM_DESCOBERTA: Sparkles,
};

export default function IconeModalidade({
  formato,
  size = 16,
  strokeWidth = 1.9,
  color = "currentColor",
  style,
}) {
  const Icon = MAPA_ICON_COMPONENTES[formato] || Sparkles;
  return (
    <Icon
      size={size}
      strokeWidth={strokeWidth}
      color={color}
      aria-hidden="true"
      style={{ flexShrink: 0, ...style }}
    />
  );
}
