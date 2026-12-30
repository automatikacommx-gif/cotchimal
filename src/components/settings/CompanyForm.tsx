import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  FileBadge2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { uploadToSupabaseStorage } from '../../lib/storage';
import { ensureValidConfig, settingsService } from '../../services/settingsService';
import { OnboardingFullConfig, ToastNotification } from '../../types';

interface CompanyFormProps {
  onShowToast: (toast: Omit<ToastNotification, 'id'>) => void;
}

export const CompanyForm: React.FC<CompanyFormProps> = ({ onShowToast }) => {
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [config, setConfig] = useState<OnboardingFullConfig>(() =>
    ensureValidConfig(settingsService.getCachedConfig())
  );
  const [companyName, setCompanyName] = useState<string>(config.company.company_name || '');
  const [legalName, setLegalName] = useState<string>(
    config.company.legal_name || config.company.contact_name || ''
  );
  const [city, setCity] = useState<string>(config.company.city || '');
  const [phone, setPhone] = useState<string>(config.company.phone || '');
  const [email, setEmail] = useState<string>(config.company.email || '');
  const [logoUrl, setLogoUrl] = useState<string>(config.company.logo_url || '');

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const syncFromConfig = (raw?: OnboardingFullConfig | null) => {
    const safe = ensureValidConfig(raw);
    setConfig(safe);
    setCompanyName(safe.company.company_name || '');
    setLegalName(safe.company.legal_name || safe.company.contact_name || '');
    setCity(safe.company.city || '');
    setPhone(safe.company.phone || '');
    setEmail(safe.company.email || '');
    setLogoUrl(safe.company.logo_url || '');
  };

  useEffect(() => {
    let active = true;
    settingsService
      .getConfig()
      .then((data) => {
        if (active) syncFromConfig(data);
      })
      .catch((err) => {
        console.error('Error cargando datos de la empresa:', err);
      });

    const unsubscribe = settingsService.subscribe((updated) => {
      if (active) syncFromConfig(updated);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setUploadingLogo(true);
    setErrorMsg(null);
    try {
      const { url } = await uploadToSupabaseStorage(file, 'logos');
      if (url) {
        setLogoUrl(url);
        onShowToast({
          type: 'info',
          message: 'Logo cargado',
          description: 'Haz clic en "Guardar cambios" para confirmar.',
        });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo subir el logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!companyName.trim()) {
      setErrorMsg('El nombre comercial es obligatorio.');
      return;
    }
    if (!city.trim()) {
      setErrorMsg('La ciudad / dirección es obligatoria.');
      return;
    }
    if (!phone.trim()) {
      setErrorMsg('El teléfono es obligatorio.');
      return;
    }

    setSaving(true);
    try {
      const nextConfig: OnboardingFullConfig = {
        ...config,
        company: {
          ...config.company,
          company_name: companyName.trim(),
          legal_name: legalName.trim(),
          // Preserva compatibilidad con la columna existente contact_name en company_settings
          contact_name: legalName.trim() || config.company.contact_name || '',
          city: city.trim(),
          phone: phone.trim(),
          email: email.trim(),
          logo_url: logoUrl.trim(),
        },
      };

      const result = await settingsService.saveFullConfig(nextConfig);
      if (result.success) {
        setConfig(nextConfig);
        onShowToast({
          type: 'success',
          message: 'Datos de la empresa guardados',
          description: 'Los cambios ya quedaron registrados.',
        });
      } else {
        setErrorMsg(result.error || 'No se pudieron guardar los cambios.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Ocurrió un error al guardar los datos.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="w-full max-w-3xl bg-white rounded-3xl p-6 sm:p-8 border border-[#E4EAE5] shadow-sm flex flex-col gap-6"
    >
      {/* Encabezado limpio */}
      <div className="flex items-center gap-3.5 pb-4 border-b border-slate-100">
        <div className="w-12 h-12 rounded-2xl bg-[#E8F5E9] text-[#0F5132] flex items-center justify-center shrink-0">
          <Building2 className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#0F5132] font-heading tracking-tight">
            Datos de la Empresa
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Información general y logotipo oficial de tu empresa para cotizaciones y comunicaciones.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Campos principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            <span>Nombre comercial *</span>
          </label>
          <input
            type="text"
            required
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Grupo Chimal Editores"
            className="w-full px-4 py-2.5 bg-[#F8FAF8] border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:bg-white focus:border-[#166534] outline-none transition-all"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
            <FileBadge2 className="w-3.5 h-3.5 text-slate-400" />
            <span>Razón social</span>
          </label>
          <input
            type="text"
            value={legalName}
            onChange={(e) => setLegalName(e.target.value)}
            placeholder="Ej. Grupo Chimal Editores S.A. de C.V."
            className="w-full px-4 py-2.5 bg-[#F8FAF8] border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:bg-white focus:border-[#166534] outline-none transition-all"
          />
        </div>

        <div className="sm:col-span-2 flex flex-col gap-1.5">
          <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            <span>Ciudad / Dirección *</span>
          </label>
          <input
            type="text"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Toluca, Edo. Méx."
            className="w-full px-4 py-2.5 bg-[#F8FAF8] border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:bg-white focus:border-[#166534] outline-none transition-all"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-slate-400" />
            <span>Teléfono *</span>
          </label>
          <input
            type="text"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="722 000 0000"
            className="w-full px-4 py-2.5 bg-[#F8FAF8] border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:bg-white focus:border-[#166534] outline-none transition-all"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-slate-400" />
            <span>Correo de contacto</span>
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ventas@grupochimal.com.mx"
            className="w-full px-4 py-2.5 bg-[#F8FAF8] border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:bg-white focus:border-[#166534] outline-none transition-all"
          />
        </div>
      </div>

      {/* Logo de la empresa */}
      <div className="flex flex-col gap-2">
        <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
          Logo
        </label>
        <input
          type="file"
          ref={logoInputRef}
          onChange={handleLogoUpload}
          accept="image/png, image/jpeg, image/svg+xml, image/webp"
          className="hidden"
        />

        <div className="border-2 border-dashed border-[#C9DDD0] hover:border-[#166534] bg-[#F8FAF8] rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors">
          {uploadingLogo ? (
            <div className="flex items-center gap-2.5 text-[#166534] text-xs font-bold py-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Subiendo logo...</span>
            </div>
          ) : logoUrl ? (
            <>
              <div className="flex items-center gap-4">
                <img
                  src={logoUrl}
                  alt="Logo de la empresa"
                  className="w-16 h-16 object-contain rounded-xl border border-slate-200 bg-white p-1.5 shrink-0"
                />
                <div className="text-left">
                  <p className="text-xs font-bold text-slate-800">Logo configurado</p>
                  <p className="text-[11px] text-slate-500">
                    PNG, JPG, SVG o WEBP
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl border border-[#C9DDD0] bg-white hover:bg-[#EFF5F0] text-[#0F5132] text-xs font-bold cursor-pointer"
                >
                  Cambiar
                </button>
                <button
                  type="button"
                  onClick={() => setLogoUrl('')}
                  className="p-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                  title="Quitar logo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="w-full flex flex-col items-center justify-center gap-2 py-2 cursor-pointer text-center"
            >
              <div className="w-11 h-11 rounded-xl bg-[#E8F5E9] text-[#166534] flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800">Haz clic para subir el logo</p>
                <p className="text-[11px] text-slate-400">PNG, JPG, SVG o WEBP</p>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Footer Guardar */}
      <div className="flex items-center justify-end pt-4 border-t border-slate-100">
        <button
          type="submit"
          disabled={saving || uploadingLogo}
          className="px-6 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'Guardando...' : 'Guardar cambios'}</span>
        </button>
      </div>
    </form>
  );
};
