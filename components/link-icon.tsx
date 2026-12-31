import { Globe, Mail, Phone } from 'lucide-react';
import { FaDiscord, FaGithub, FaInstagram, FaLinkedinIn, FaSnapchat, FaSpotify, FaTelegram, FaTiktok, FaWhatsapp, FaXTwitter, FaYoutube } from 'react-icons/fa6';

const icons = {
  instagram: FaInstagram, linkedin: FaLinkedinIn, whatsapp: FaWhatsapp, x: FaXTwitter, snapchat: FaSnapchat, tiktok: FaTiktok,
  youtube: FaYoutube, github: FaGithub, telegram: FaTelegram, spotify: FaSpotify, discord: FaDiscord, phone: Phone, email: Mail, website: Globe,
};

export function LinkIcon({ platform, className = 'size-5' }: { platform: string; className?: string }) {
  const Icon = icons[platform as keyof typeof icons] ?? Globe;
  return <Icon className={className} aria-hidden="true" />;
}
