import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { CHALCHITRA } from '../data/content.js';
import {
  initAuth,
  isSubscriber,
  getSubscription,
  grantLocalAccess,
  logoutAuth,
  syncSubscriberState,
} from '../utils/auth.js';
import {
  CONTACT_KEY,
  MYLIST_KEY,
  LIKES_KEY,
  SELECTED_VIDEO_KEY,
  sanitizeIndianMobile,
  isValidIndianMobile,
  getContact,
  saveContact,
  phoneFromCookie,
  readCachedMsisdn,
  clearPhoneCookie,
  toggleIdInSet,
  readIdSet,
  DEFAULT_LOGIN_PHONE,
} from '../utils/phone.js';
import { titleDetailMeta, getVideoById, loadCachedDuration, saveCachedDuration, formatDurationMins } from '../utils/video.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [subscriber, setSubscriber] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [exploreSection, setExploreSection] = useState(null);
  const [comingDetailIdx, setComingDetailIdx] = useState(null);
  const [titleDetailVideo, setTitleDetailVideo] = useState(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [unlockLoading, setUnlockLoading] = useState(false);
  const [phoneInput, setPhoneInput] = useState(DEFAULT_LOGIN_PHONE);
  const [phoneError, setPhoneError] = useState('');
  const [playerVideo, setPlayerVideo] = useState(null);
  const [toast, setToast] = useState('');
  const [listVersion, setListVersion] = useState(0);

  const toggleListItem = useCallback((key, id) => {
    const added = toggleIdInSet(key, id);
    setListVersion((v) => v + 1);
    return added;
  }, []);

  const refreshSubscriber = useCallback(() => {
    syncSubscriberState();
    setSubscriber(isSubscriber());
  }, []);

  useEffect(() => {
    initAuth().then(() => {
      setSubscriber(isSubscriber());
      setReady(true);
    });
  }, []);

  useEffect(() => {
    const anyModal = menuOpen || exploreSection || comingDetailIdx !== null || titleDetailVideo || unlockOpen || playerVideo;
    document.body.style.overflow = anyModal ? 'hidden' : '';
    document.body.classList.toggle('title-detail-open', !!titleDetailVideo);
    return () => {
      document.body.style.overflow = '';
      document.body.classList.remove('title-detail-open');
    };
  }, [menuOpen, exploreSection, comingDetailIdx, titleDetailVideo, unlockOpen, playerVideo]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (titleDetailVideo) setTitleDetailVideo(null);
        else if (comingDetailIdx !== null) setComingDetailIdx(null);
        else if (exploreSection) setExploreSection(null);
        else if (unlockOpen) setUnlockOpen(false);
        else if (menuOpen) setMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [titleDetailVideo, comingDetailIdx, exploreSection, unlockOpen, menuOpen]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 1800);
  }, []);

  const rememberSelectedVideo = useCallback((video) => {
    if (!video?.id) return;
    try {
      sessionStorage.setItem(SELECTED_VIDEO_KEY, JSON.stringify({
        id: video.id,
        displayThumb: video.displayThumb || '',
        aspect: video.aspect || 'landscape',
      }));
    } catch { /* ignore */ }
  }, []);

  const openTitleDetail = useCallback((video) => {
    if (!video) return;
    setSelectedVideo(video);
    setTitleDetailVideo(video);
    setComingDetailIdx(null);
    setUnlockOpen(false);
  }, []);

  const openUnlock = useCallback(() => {
    const saved = sanitizeIndianMobile(readCachedMsisdn() || (getContact()?.phone) || phoneFromCookie());
    setPhoneInput(isValidIndianMobile(saved) ? saved : DEFAULT_LOGIN_PHONE);
    setPhoneError('');
    setUnlockOpen(true);
  }, []);

  const playVideo = useCallback((video) => {
    setSelectedVideo(video);
    rememberSelectedVideo(video);
    if (isSubscriber()) {
      openTitleDetail(video);
      return;
    }
    openUnlock();
  }, [rememberSelectedVideo, openTitleDetail, openUnlock]);

  const handlePhoneChange = useCallback((value) => {
    const raw = sanitizeIndianMobile(value);
    const readyLen = raw.length === 9 || raw.length === 10;
    setPhoneError(readyLen && !isValidIndianMobile(raw) ? 'unlock.invalid' : '');
    setPhoneInput(raw);
  }, []);

  const unlockStepNext = useCallback(async () => {
    const phone = sanitizeIndianMobile(phoneInput) || DEFAULT_LOGIN_PHONE;
    if (!isValidIndianMobile(phone)) {
      setPhoneError('unlock.invalid');
      return;
    }
    setPhoneError('');
    setUnlockLoading(true);
    try {
      saveContact({ phone });
      grantLocalAccess(phone);
      refreshSubscriber();
      setUnlockOpen(false);
      if (selectedVideo) openTitleDetail(selectedVideo);
    } finally {
      setUnlockLoading(false);
    }
  }, [phoneInput, selectedVideo, openTitleDetail, refreshSubscriber]);

  const logoutAccount = useCallback(() => {
    logoutAuth();
    try {
      sessionStorage.removeItem(CONTACT_KEY);
      sessionStorage.removeItem(SELECTED_VIDEO_KEY);
    } catch { /* ignore */ }
    clearPhoneCookie();
    setPlayerVideo(null);
    setSelectedVideo(null);
    setPhoneInput(DEFAULT_LOGIN_PHONE);
    refreshSubscriber();
  }, [refreshSubscriber]);

  const value = {
    ready,
    subscriber,
    selectedVideo,
    setSelectedVideo,
    menuOpen,
    setMenuOpen,
    exploreSection,
    setExploreSection,
    comingDetailIdx,
    setComingDetailIdx,
    titleDetailVideo,
    setTitleDetailVideo,
    unlockOpen,
    setUnlockOpen,
    unlockLoading,
    phoneInput,
    phoneError,
    playerVideo,
    setPlayerVideo,
    toast,
    showToast,
    playVideo,
    openTitleDetail,
    openUnlock,
    handlePhoneChange,
    unlockStepNext,
    logoutAccount,
    refreshSubscriber,
    getSubscription,
    titleDetailMeta,
    getVideoById,
    toggleIdInSet: toggleListItem,
    readIdSet,
    listVersion,
    MYLIST_KEY,
    LIKES_KEY,
    loadCachedDuration,
    saveCachedDuration,
    formatDurationMins,
    CHALCHITRA,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
