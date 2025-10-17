import React, { useState, useEffect } from "react";
import { Globe } from "lucide-react";
import axios from "axios";
import "../styles/LanguageSelector.css";

const API_BASE_URL = "http://localhost:5002";

const LanguageSelector = ({
  selectedLanguage,
  onLanguageChange,
  theme = "modern",
}) => {
  const [languages, setLanguages] = useState({});
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLanguages();
  }, []);

  const fetchLanguages = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/languages`);
      if (response.data.success) {
        setLanguages(response.data.languages);
      } else {
        // Fallback to default languages
        setLanguages({
          en: { name: "English", native: "English" },
        });
      }
    } catch (error) {
      console.error("Failed to fetch languages:", error);
      // Fallback to default
      setLanguages({
        en: { name: "English", native: "English" },
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLanguageSelect = (langCode) => {
    onLanguageChange(langCode);
    setIsOpen(false);
  };

  if (loading) {
    return (
      <div className={`language-selector ${theme}`}>
        <Globe size={18} />
        <span>Loading...</span>
      </div>
    );
  }

  const currentLang = languages[selectedLanguage] ||
    languages["en"] || { name: "English", native: "English" };

  return (
    <div className={`language-selector ${theme} ${isOpen ? "open" : ""}`}>
      <button
        className={`language-button ${theme}`}
        onClick={() => setIsOpen(!isOpen)}
        title="Select Language"
      >
        <Globe size={18} />
        <span className="current-language">{currentLang.native}</span>
        <span className="dropdown-arrow">{isOpen ? "▲" : "▼"}</span>
      </button>

      {isOpen && (
        <div className={`language-dropdown ${theme}`}>
          {Object.entries(languages).map(([code, info]) => (
            <button
              key={code}
              className={`language-option ${
                code === selectedLanguage ? "selected" : ""
              } ${theme}`}
              onClick={() => handleLanguageSelect(code)}
            >
              <span className="language-native">{info.native}</span>
              <span className="language-english">{info.name}</span>
              {code === selectedLanguage && (
                <span className="check-mark">✓</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LanguageSelector;
