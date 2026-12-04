import { Link, NavLink, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { FaPlus } from "react-icons/fa";
import { useAuth } from "../contexts/AuthContext";

export default function Header() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const onLogout = async () => {
    try {
      await logout();
      toast.success("로그아웃했어요.");
      navigate("/");
    } catch (error) {
      toast.error((error as Error).message);
    }
  };
  return (
    <header className="header">
      <div className="header__inner">
        <Link to="/" className="logo" aria-label="코스핀 홈">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span>코스핀</span>
        </Link>
        <nav className="nav" aria-label="주 메뉴">
          <NavLink to="/" end>코스 찾기</NavLink>
          {user && <NavLink to="/me">내 코스</NavLink>}
          {isAdmin && <NavLink to="/admin">관리</NavLink>}
        </nav>
        <div className="header__actions">
          <Link to="/upload" className="btn btn--primary btn--small"><FaPlus aria-hidden /> 코스 올리기</Link>
          {user ? (
            <>
              <Link to="/me" className="avatar" title={user.name}>
                {user.avatar ? <img src={user.avatar} alt="" /> : user.name.slice(0, 1)}
              </Link>
              <button type="button" className="btn btn--ghost btn--small" onClick={onLogout}>로그아웃</button>
            </>
          ) : (
            <Link to="/login" className="btn btn--ghost btn--small">로그인</Link>
          )}
        </div>
      </div>
    </header>
  );
}
