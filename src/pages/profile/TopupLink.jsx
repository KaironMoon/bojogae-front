/* eslint-disable react/prop-types */
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { isAndroidWebView } from '@/utils/android-webview';

export default function TopupLink({ compact = false, product, showPricing = false }) {
  const { user } = useAuth();
  const restricted = user && (user.role !== 'USER' || user.group_id);
  if (isAndroidWebView || (restricted && !showPricing)) return null;
  const label = product ? product.cockles + '꼬막 추가 구매 · ' + product.amount.toLocaleString('ko-KR') + '원' : '꼬막 추가 구매';
  const link = <Link to={user ? '/profile?topup=1' : '/login?method=personal'}
    className="block text-center px-3 py-2 rounded-xl bg-[#121314] text-white text-xs font-black">
    {user ? label : '로그인 후 추가 구매'}
  </Link>;
  if (compact) return link;
  return <div className="ns-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-[#fffbeb]">
    <div className="flex items-center gap-3">
      <img src="/images/kkomak.svg" alt="" width="32" height="32" />
      <div>
        <p className="text-base font-black text-[#121314]">150꼬막 추가 구매 · 9,900원</p>
        <p className="text-xs font-semibold text-[#4e5968]">개인 카드 구독 회원 전용 · 1회 결제 · 구매일부터 1년 유효</p>
      </div>
    </div>
    {restricted ? <button type="button"
      className="px-3 py-2 rounded-xl bg-white border border-[#d1d6db] text-[#4e5968] text-xs font-black"
      onClick={() => window.alert(user.group_id
        ? '단체 회원은 개인 꼬막을 추가 구매할 수 없습니다. 소속 단체에 꼬막 배분을 요청해 주세요.'
        : '관리자 계정은 꼬막을 추가 구매할 수 없습니다. 카드로 유료 구독 중인 개인 회원 계정에서 구매해 주세요.')}>
      꼬막 추가 구매
    </button> : link}
  </div>;
}
