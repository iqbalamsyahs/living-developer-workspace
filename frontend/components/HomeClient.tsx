"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { HUD } from "@/components/view/HUD";
import { IntroCard } from "@/components/view/IntroCard";
import { StandardView } from "@/components/view/StandardView";
import { SplashScreen } from "@/components/view/SplashScreen";
import { Modal } from "@/components/ui/Modal";
import { ModalContent } from "@/components/modal/ModalContent";
import { ProjectModalContent } from "@/components/modal/ProjectModalContent";
import dynamic from "next/dynamic";
import { SceneBoundary } from "@/components/scene/SceneBoundary";
import { MonitorScreen } from "@/components/desktop/MonitorScreen";
import { BookScreen } from "@/components/book/BookScreen";
import { BadgeScreen } from "@/components/badge/BadgeScreen";
import { PcScreen } from "@/components/pc/PcScreen";
import { PhoneScreen } from "@/components/phone/PhoneScreen";
import { hireMeHref, resumeHref, type ContentItem, type PortfolioData } from "@/lib/portfolio";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useWebGL } from "@/hooks/useWebGL";
import { sortJobs } from "@/lib/badges";
import { firstPart, stackRows, type PcPart } from "@/lib/pc";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { activeRoomIds, ROOM_LABELS, type RoomId } from "@/lib/room";
import { SCENE_TIMEOUT_MS, shouldLeaveSplash, SPLASH_MIN_MS } from "@/lib/splash";

// ssr:false + dynamic keeps three.js out of the mobile bundle and the server render.
const DesktopScene = dynamic(
  () => import("@/components/scene/DesktopScene").then((m) => m.DesktopScene),
  { ssr: false },
);

// z-scale: 3D canvas 0 | objects' screens 5 | HUD overlay 10 | modal dialog top-layer.

// The toggle that was focused unmounts with its view; land on the new view's heading.
const focusHeading = () => requestAnimationFrame(() => document.querySelector<HTMLElement>("h1")?.focus());

interface HomeClientProps {
  portfolio: PortfolioData;
}

export function HomeClient({ portfolio }: HomeClientProps) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  // Auto view: HUD on desktop, Standard View on mobile. The override locks
  // the user's choice after a manual toggle; resizing never auto-flips back.
  const [standardOverride, setStandardOverride] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  // null until probed on the client; the 3D bundle only loads once WebGL is known to work.
  const webgl = useWebGL();
  const [activeModal, setActiveModal] = useState<string | null>(null);
  // Boot splash. SSR media query defaults to the mobile StandardView, so the
  // first paint is always Standard; without a cover, desktop users see a
  // Standard->HUD flash. Keep the splash opaque through hydration + the
  // media-query flip, then fade it out. (Splash is 100% opacity over the
  // canvas, so the flip is invisible underneath.)
  // On desktop it also stays until room.glb is on screen, so nobody sees an empty canvas.
  const [splashLeaving, setSplashLeaving] = useState(false);
  const [splashGone, setSplashGone] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  useEffect(() => {
    // Mobile keeps the SSR Standard View, so there is no flip to hide: drop the
    // splash at once (CSS already hides it there before hydration).
    const mobile = !window.matchMedia("(min-width: 768px)").matches;
    const t = setTimeout(() => (mobile ? setSplashGone(true) : setMinElapsed(true)), mobile ? 0 : SPLASH_MIN_MS);
    return () => clearTimeout(t);
  }, []);
  const needsScene = isDesktop && !standardOverride && webgl !== false;
  if (!splashLeaving && shouldLeaveSplash({ minElapsed, needsScene, sceneReady })) setSplashLeaving(true);

  const showHUD = isDesktop && !standardOverride && webgl === true;
  const [focus, setFocus] = useState<RoomId | null>(null);
  const [lampOn, setLampOn] = useState(true);
  // The project open on the monitor. It stays open while the camera leaves, until it has arrived elsewhere.
  const [projectId, setProjectId] = useState<string | null>(null);
  const [screenMounted, setScreenMounted] = useState(false);
  const [phoneMounted, setPhoneMounted] = useState(false);
  const [badgesMounted, setBadgesMounted] = useState(false);
  const [bookMounted, setBookMounted] = useState(false);
  const [pcMounted, setPcMounted] = useState(false);
  // The PC component whose skills are showing (null: the one it opens on), and the one pointed at.
  const [pickedPart, setPickedPart] = useState<PcPart | null>(null);
  const [hotPart, setHotPart] = useState<PcPart | null>(null);
  const pcRows = useMemo(() => stackRows(portfolio.items.stack.stack, portfolio.siteConfig.categoryLabels), [portfolio]);
  const pcPicked = pickedPart ?? firstPart(pcRows);
  if (focus === "stack" && !pcMounted) setPcMounted(true);
  if (focus !== "stack" && hotPart !== null) setHotPart(null);
  if (!pcMounted && focus !== "stack" && pickedPart !== null) setPickedPart(null);
  // The ID badge to hold: the newest, unless one on the wall was clicked.
  const [badge, setBadge] = useState(0);
  const jobs = useMemo(() => sortJobs(portfolio.items.about?.experiences), [portfolio]);
  if (focus === "experience" && !badgesMounted) setBadgesMounted(true);
  if (focus !== "experience" && badge !== 0) setBadge(0);
  if (focus === "about" && !bookMounted) setBookMounted(true);
  if (focus === "showcase" && !screenMounted) setScreenMounted(true);
  if (focus === "contact" && !phoneMounted) setPhoneMounted(true);
  // Leaving the HUD (resize, toggle) drops whatever was open so it can't resurface later.
  if (!showHUD && (focus != null || screenMounted || phoneMounted || badgesMounted || bookMounted || pcMounted)) {
    setFocus(null);
    setBadgesMounted(false);
    setBookMounted(false);
    setPcMounted(false);
    setPhoneMounted(false);
    setScreenMounted(false);
    setProjectId(null);
  }
  // Where the camera last finished flying to; the monitor and the phone wait for their own arrival.
  const [arrived, setArrived] = useState<RoomId | null>(null);
  const onMonitor = focus === "showcase";
  const reading = onMonitor && projectId != null;
  const destination = `${focus}:${reading}:${badge}`;
  const [prevDestination, setPrevDestination] = useState(destination);
  if (destination !== prevDestination) {
    setPrevDestination(destination);
    setArrived(null);
  }
  const onArrive = useCallback((at: RoomId | null) => {
    setArrived(at);
    if (at !== "contact") setPhoneMounted(false);
    if (at !== "experience") setBadgesMounted(false);
    if (at !== "about") setBookMounted(false);
    if (at !== "stack") setPcMounted(false);
    if (at === "showcase") return;
    setScreenMounted(false);
    setProjectId(null);
  }, []);
  const monitorReady = onMonitor && arrived === "showcase";
  const onPhone = focus === "contact";
  const phoneOpen = onPhone && arrived === "contact";
  const onBadges = focus === "experience";
  const badgeOpen = onBadges && arrived === "experience";
  const onPc = focus === "stack";
  const pcOpen = onPc && arrived === "stack";
  const onBook = focus === "about";
  const bookOpen = onBook && arrived === "about";
  // Mid-flight their screens ignore clicks, so a double-click on one lands on the canvas: not meant for what is there.
  const settling = focus != null && arrived !== focus;
  // The phone stops buzzing on the desk once it has been picked up.
  const [contactOpenedOnce, setContactOpenedOnce] = useState(false);
  if (onPhone && !contactOpenedOnce) setContactOpenedOnce(true);
  const active = useMemo(() => activeRoomIds(portfolio), [portfolio]);
  const nav = useMemo(() => active.map((id) => ({ id, label: ROOM_LABELS[id] })), [active]);
  const reducedMotion = useReducedMotion();

  const toggleView = () => {
    setStandardOverride((overridden) => !overridden);
    setActiveModal(null);
    setFocus(null);
    focusHeading();
  };
  const handleSceneFailure = useCallback(() => {
    setSceneFailed(true);
    setStandardOverride(true);
    setActiveModal(null);
    setFocus(null);
    focusHeading();
  }, []);
  // room.glb never arrived (slow or blocked network): give up to Standard View rather than hold the splash.
  useEffect(() => {
    if (!showHUD || sceneReady) return;
    const t = setTimeout(handleSceneFailure, SCENE_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [showHUD, sceneReady, handleSceneFailure]);
  const closeModal = () => setActiveModal(null);
  const closePanel = useCallback(() => {
    setFocus(null);
    // Next frame: below lg the nav is hidden until the panel is gone.
    if (focus) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-room="${focus}"]`)?.focus());
  }, [focus]);
  useEffect(() => {
    // The phone owns Esc once open; during the flight Esc cancels here. On the monitor it steps back once.
    if (focus == null || phoneOpen || activeModal != null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (reading) setProjectId(null);
      else closePanel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus, reading, phoneOpen, activeModal, closePanel]);
  const resume = resumeHref({ resumeFileUrl: portfolio.profile.resumeFileUrl });

  const activeContent = activeModal ? portfolio.items[activeModal] : undefined;

  const renderModalContent = (content: ContentItem, onClose: () => void) =>
    content.kind === "project" ? (
      <ProjectModalContent content={content} onClose={onClose} />
    ) : (
      <ModalContent content={content} onClose={onClose} />
    );

  return (
    <>
      {!splashGone && (
        <SplashScreen
          leaving={splashLeaving}
          onTransitionEnd={() => setSplashGone(true)}
          brand={portfolio.siteConfig.brand}
          splashLine={portfolio.siteConfig.splashLine}
        />
      )}

      {showHUD ? (
        <>
          <SceneBoundary onError={handleSceneFailure}>
          <DesktopScene
            active={active}
            labels={ROOM_LABELS}
            focus={focus}
            detail={reading}
            screen={
              screenMounted ? (
                <MonitorScreen
                  projects={portfolio.projects}
                  projectId={projectId}
                  ready={monitorReady}
                  visible={onMonitor}
                  onOpen={setProjectId}
                  onBack={() => setProjectId(null)}
                  onExit={closePanel}
                />
              ) : null
            }
            phoneScreen={
              phoneMounted ? (
                <PhoneScreen
                  name={portfolio.profile.name}
                  contact={portfolio.profile.contact}
                  services={portfolio.items.stack.services}
                  availability={portfolio.profile.availability}
                  photo={portfolio.profile.photo}
                  ready={phoneOpen}
                  visible={onPhone}
                  onExit={closePanel}
                />
              ) : null
            }
            badges={{
              count: jobs.length,
              open: badge,
              onPick: (i) => {
                if (!settling) setBadge(i);
              },
              screens: badgesMounted
                ? jobs.map((job, i) => (
                    <BadgeScreen
                      key={i}
                      job={job}
                      index={i}
                      count={jobs.length}
                      name={portfolio.profile.name}
                      photo={portfolio.profile.photo}
                      ready={badgeOpen && badge === i}
                      visible={onBadges && badge === i}
                      onGo={setBadge}
                    />
                  ))
                : null,
            }}
            bookScreen={
              bookMounted ? (
                <BookScreen
                  name={portfolio.profile.name}
                  about={portfolio.items.about}
                  journal={portfolio.journalEntries}
                  faq={portfolio.profile.faq}
                  ready={bookOpen}
                  visible={onBook}
                  reducedMotion={reducedMotion}
                  onOpenItem={setActiveModal}
                />
              ) : null
            }
            pc={{
              picked: pcPicked,
              hot: hotPart,
              ready: pcOpen,
              screen: pcMounted ? (
                <PcScreen
                  rows={pcRows}
                  aiNote={portfolio.items.stack.aiNote}
                  ready={pcOpen}
                  visible={onPc}
                  picked={pcPicked}
                  onPick={setPickedPart}
                  onHot={setHotPart}
                />
              ) : null,
            }}
            onSelect={(id) => {
              if (!settling) setFocus(id);
            }}
            onBackgroundClick={(e) => {
              // The second click of a double-click is meant for what the first one opened.
              if (!settling && e.detail < 2) closePanel();
            }}
            onContextLost={handleSceneFailure}
            reducedMotion={reducedMotion}
            onArrive={onArrive}
            paused={phoneOpen || badgeOpen || bookOpen || (monitorReady && reading)}
            contactOpenedOnce={contactOpenedOnce}
            onReady={() => setSceneReady(true)}
            lampOn={lampOn}
            onToggleLamp={() => setLampOn((on) => !on)}
          />
          </SceneBoundary>
          <HUD
            brand={portfolio.siteConfig.brand}
            nav={nav}
            openId={focus}
            onToggleStandard={toggleView}
            onOpen={setFocus}
            onClose={closePanel}
            hireMeHref={hireMeHref(portfolio.profile.contact)}
            resumeHref={resume}
            availability={portfolio.profile.availability}
            lampOn={lampOn}
            onToggleLamp={() => setLampOn((on) => !on)}
          />
          {focus == null ? (
            <IntroCard
              name={portfolio.profile.name}
              tagline={portfolio.siteConfig.heroTagline}
              resumeHref={resume}
              resumeLabel={portfolio.siteConfig.ctas.resume}
              hireMeHref={hireMeHref(portfolio.profile.contact)}
            />
          ) : null}
        </>
      ) : (
        <StandardView
          portfolio={portfolio}
          onToggleHUD={isDesktop ? toggleView : undefined}
          onOpen={setActiveModal}
          resumeHref={resume}
        />
      )}

      {sceneFailed && !showHUD && (
        <p
          role="status"
          className="fixed bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-md border border-line bg-surface/90 px-4 py-2 text-sm text-text-primary"
        >
          The 3D scene could not load, so you are seeing the standard view.
        </p>
      )}

      {activeContent && (
        <Modal
          open
          onClose={closeModal}
          ariaLabelledBy={`${activeContent.id}-title`}
        >
          {renderModalContent(activeContent, closeModal)}
        </Modal>
      )}
    </>
  );
}
