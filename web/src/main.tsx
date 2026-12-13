import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import Agents from "./pages/Agents";
import Browse from "./pages/Browse";
import Home from "./pages/Home";
import Me from "./pages/Me";
import Publish from "./pages/Publish";
import Skill from "./pages/Skill";
import { A, Shell, WalletModal, useLocation } from "./ui";

function NotFound() {
  return (
    <Shell active="">
      <div className="pad"><div className="empty tall"><h1>Nothing here</h1><A href="/" className="btn primary">Home</A></div></div>
    </Shell>
  );
}

const TITLES: Record<string, string> = { "/": "Frog SI Market", "/skills": "Skills | Frog SI Market", "/search": "Search | Frog SI Market", "/agents": "Agents | Frog SI Market", "/me": "Account | Frog SI Market", "/publish": "Publish | Frog SI Market" };

function Page() {
  const { path } = useLocation();
  const skill = path.match(/^\/s\/([a-z0-9-]+)$/);
  useEffect(() => { if (TITLES[path]) document.title = TITLES[path]; else if (!skill) document.title = "Frog SI Market"; }, [path, skill]);
  if (path === "/") return <Home />;
  if (path === "/skills") return <Browse mode="browse" />;
  if (path === "/search") return <Browse mode="search" />;
  if (skill) return <Skill key={skill[1]} id={skill[1]!} />;
  if (path === "/agents") return <Agents />;
  if (path === "/me") return <Me />;
  if (path === "/publish") return <Publish />;
  return <NotFound />;
}

createRoot(document.getElementById("root")!).render(<StrictMode><Page /><WalletModal /></StrictMode>);
