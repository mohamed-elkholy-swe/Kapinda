import Icon, { type Name } from './Icon';
import './admin-settings.css';

export default function SettingsCardHeading({ icon, title, description }: { icon: Name; title: string; description?: string }) {
  return <header className="settings-card-heading">
    <span className="settings-card-icon"><Icon name={icon} size={20} /></span>
    <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
  </header>;
}
