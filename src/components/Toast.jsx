import { useApp } from '../context/AppContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';

export default function Toast() {
  const { toast } = useApp();
  const { t } = useLang();
  if (!toast) return null;
  return (
    <div className={`td-toast show`} role="status">{t(toast)}</div>
  );
}
