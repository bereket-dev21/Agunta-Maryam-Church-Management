
import { useState, useEffect } from 'react';

import {
  Church,
  MapPin,
  Wallet,
  AlertCircle,
  Save,
  RotateCcw,
  CheckCircle,
  Coins,
  Loader2,
} from 'lucide-react';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

const DEFAULT_SETTINGS = {
  churchName: 'Agunta Maryam Church',
  churchLocation: 'Agunta, Ethiopia',
  monthlyContribution: 300,
  monthlyPenalty: 20,
  currency: 'ETB',
};

function mapSettings(data) {
  return {
    churchName: data.church_name || DEFAULT_SETTINGS.churchName,
    churchLocation:
      data.church_location || DEFAULT_SETTINGS.churchLocation,
    monthlyContribution: Number(
      data.monthly_contribution ?? DEFAULT_SETTINGS.monthlyContribution
    ),
    monthlyPenalty: Number(
      data.monthly_penalty ?? DEFAULT_SETTINGS.monthlyPenalty
    ),
    currency: data.currency || DEFAULT_SETTINGS.currency,
  };
}

function getAuthHeaders() {
  const token = localStorage.getItem('adminToken');

  return {
    Authorization: `Bearer ${token}`,
  };
}

function handleUnauthorized() {
  localStorage.removeItem('adminToken');
  window.location.reload();
}

function Settings({ settings, setSettings }) {
  const [formData, setFormData] = useState(
    settings || DEFAULT_SETTINGS
  );

  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // LOAD SETTINGS FROM DATABASE
  useEffect(() => {
    let isMounted = true;

    async function loadSettings() {
      try {
        setLoading(true);
        setError('');

        const response = await fetch(`${API_URL}/settings`, {
          method: 'GET',
          headers: {
            ...getAuthHeaders(),
          },
        });

        if (response.status === 401 || response.status === 403) {
          handleUnauthorized();
          return;
        }

        const data = await response.json();

        if (!response.ok || !data.success || !data.settings) {
          throw new Error(
            data.message || 'Failed to load church settings.'
          );
        }

        const formatted = mapSettings(data.settings);

        if (isMounted) {
          setFormData(formatted);
          setSettings(formatted);

          localStorage.setItem(
            'churchSettings',
            JSON.stringify(formatted)
          );
        }
      } catch (err) {
        console.error('LOAD SETTINGS ERROR:', err);

        if (isMounted) {
          setError(
            err.message || 'Could not connect to the server.'
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadSettings();

    return () => {
      isMounted = false;
    };
  }, [setSettings]);

  // HANDLE INPUT CHANGES
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setSuccess('');
    setError('');
  };

  // SAVE SETTINGS TO DATABASE
  const saveSettings = async (updatedSettings) => {
    const payload = {
      church_name: updatedSettings.churchName,
      church_location: updatedSettings.churchLocation,
      monthly_contribution: Number(
        updatedSettings.monthlyContribution
      ),
      monthly_penalty: Number(updatedSettings.monthlyPenalty),
      currency: updatedSettings.currency,
    };

    const response = await fetch(`${API_URL}/settings`, {
      method: 'PUT',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (response.status === 401 || response.status === 403) {
      handleUnauthorized();
      throw new Error('Your session has expired. Please login again.');
    }

    const data = await response.json();

    if (!response.ok || !data.success || !data.settings) {
      throw new Error(
        data.message || 'Failed to save settings.'
      );
    }

    return mapSettings(data.settings);
  };

  // SAVE BUTTON
  const handleSave = async (e) => {
    e.preventDefault();

    const updatedSettings = {
      ...formData,
      churchName: String(formData.churchName || '').trim(),
      churchLocation: String(formData.churchLocation || '').trim(),
      monthlyContribution: Number(formData.monthlyContribution),
      monthlyPenalty: Number(formData.monthlyPenalty),
    };

    if (
      !updatedSettings.churchName ||
      !updatedSettings.churchLocation ||
      !Number.isFinite(updatedSettings.monthlyContribution) ||
      updatedSettings.monthlyContribution <= 0 ||
      !Number.isFinite(updatedSettings.monthlyPenalty) ||
      updatedSettings.monthlyPenalty < 0
    ) {
      setError('Please enter valid settings.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const savedSettings = await saveSettings(updatedSettings);

      setFormData(savedSettings);
      setSettings(savedSettings);

      localStorage.setItem(
        'churchSettings',
        JSON.stringify(savedSettings)
      );

      setSuccess('Settings saved successfully!');
    } catch (err) {
      console.error('SAVE SETTINGS ERROR:', err);

      setError(
        err.message || 'Failed to save settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  // RESET DEFAULT SETTINGS
  const handleReset = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to restore the default church settings?'
    );

    if (!confirmed) return;

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const savedSettings = await saveSettings(DEFAULT_SETTINGS);

      setFormData(savedSettings);
      setSettings(savedSettings);

      localStorage.setItem(
        'churchSettings',
        JSON.stringify(savedSettings)
      );

      setSuccess('Default settings restored successfully!');
    } catch (err) {
      console.error('RESET SETTINGS ERROR:', err);

      setError(
        err.message || 'Failed to restore settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="settings-page">
        <div className="settings-success">
          <Loader2 size={18} className="spin" />
          <span>Loading church settings...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="settings-page">
      <div className="page-heading">
        <div>
          <h1>Church Settings</h1>
          <p>Manage your church information and financial rules.</p>
        </div>

        <div className="settings-heading-icon">
          <Church size={28} />
        </div>
      </div>

      {success && (
        <div className="settings-success">
          <CheckCircle size={18} />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="settings-success" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <form className="settings-form" onSubmit={handleSave}>
        {/* CHURCH INFORMATION */}
        <div className="settings-card">
          <div className="settings-card-heading">
            <Church size={21} />

            <div>
              <h2>Church Information</h2>
              <p>Update your church details.</p>
            </div>
          </div>

          <div className="settings-fields">
            <div className="settings-field">
              <label>Church Name</label>

              <div className="settings-input-icon">
                <Church size={18} />

                <input
                  type="text"
                  name="churchName"
                  value={formData.churchName}
                  onChange={handleChange}
                  placeholder="Enter church name"
                  required
                />
              </div>
            </div>

            <div className="settings-field">
              <label>Church Location</label>

              <div className="settings-input-icon">
                <MapPin size={18} />

                <input
                  type="text"
                  name="churchLocation"
                  value={formData.churchLocation}
                  onChange={handleChange}
                  placeholder="Enter church location"
                  required
                />
              </div>
            </div>
          </div>
        </div>

        {/* FINANCIAL SETTINGS */}
        <div className="settings-card">
          <div className="settings-card-heading">
            <Wallet size={21} />

            <div>
              <h2>Financial Settings</h2>
              <p>Configure monthly contribution and penalty.</p>
            </div>
          </div>

          <div className="settings-fields">
            <div className="settings-field">
              <label>Monthly Contribution</label>

              <div className="settings-input-icon">
                <Coins size={18} />

                <input
                  type="number"
                  name="monthlyContribution"
                  min="1"
                  step="0.01"
                  value={formData.monthlyContribution}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="settings-field">
              <label>Late Payment Penalty</label>

              <div className="settings-input-icon">
                <AlertCircle size={18} />

                <input
                  type="number"
                  name="monthlyPenalty"
                  min="0"
                  step="0.01"
                  value={formData.monthlyPenalty}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="settings-field">
              <label>Currency</label>

              <div className="settings-input-icon">
                <Wallet size={18} />

                <select
                  name="currency"
                  value={formData.currency}
                  onChange={handleChange}
                >
                  <option value="ETB">ETB - Ethiopian Birr</option>
                  <option value="USD">USD - US Dollar</option>
                </select>
              </div>
            </div>
          </div>

          <div className="settings-note">
            <AlertCircle size={18} />

            <p>
              The penalty is applied for each previous unpaid month.
              The current month does not receive a penalty before it ends.
            </p>
          </div>
        </div>

        {/* ACTION BUTTONS */}
        <div className="settings-actions">
          <button
            type="button"
            className="reset-button"
            onClick={handleReset}
            disabled={saving}
          >
            <RotateCcw size={18} />
            Reset Defaults
          </button>

          <button
            type="submit"
            className="save-settings-button"
            disabled={saving}
          >
            {saving ? (
              <Loader2 size={18} className="spin" />
            ) : (
              <Save size={18} />
            )}

            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default Settings;
