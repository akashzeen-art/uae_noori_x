import ExploreModal from './ExploreModal.jsx';
import ComingDetailModal from './ComingDetailModal.jsx';
import TitleDetailModal from './TitleDetailModal.jsx';
import UnlockModal from './UnlockModal.jsx';
import PlayerModal from './PlayerModal.jsx';
import Toast from './Toast.jsx';

export default function GlobalModals() {
  return (
    <>
      <ExploreModal />
      <ComingDetailModal />
      <TitleDetailModal />
      <UnlockModal />
      <PlayerModal />
      <Toast />
    </>
  );
}
