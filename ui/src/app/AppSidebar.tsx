import { useEffect } from 'react'
import { LibraryIcon, LightbulbIcon, SearchIcon, SettingsIcon, TagsIcon, TextSearchIcon } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { improvementProjects } from '@/content/improvements'
import { isShownByDefault } from '@/content/proposalBlocks'
import { library } from '@/content/library'
import { m } from '@/i18n'
import { AgentJobSlot } from '@/jobs/AgentJobSlot'
import { InstallMenuItem } from '@/pwa/InstallMenuItem'
import { OfflineIndicator } from '@/pwa/OfflineIndicator'
import { LanguageSwitcher } from './LanguageSwitcher'
import { LogoMark } from './LogoMark'
import { usePalette } from './paletteContext'
import { ThemeSwitcher } from './ThemeSwitcher'

const activeProposalCount = improvementProjects.reduce(
  (total, project) => total + project.proposals.filter((proposal) => isShownByDefault(proposal.status)).length,
  0,
)

export function AppSidebar() {
  const { setOpen } = usePalette()
  const { setOpenMobile } = useSidebar()
  const location = useLocation()

  useEffect(() => {
    setOpenMobile(false)
  }, [location.pathname, location.search, setOpenMobile])

  const isVideoRoute = location.pathname === '/' || location.pathname.startsWith('/video/')
  const isImprovementsRoute = location.pathname.startsWith('/improvements')
  const isTopicIndex = location.pathname === '/topics'

  return (
    <Sidebar aria-label={m.app.mainNavigation}>
      <SidebarHeader className="gap-4 px-4 pt-5">
        <Link to="/" className="flex items-center gap-2.5 rounded-md">
          <LogoMark />
          <span className="font-heading text-[1.35rem] leading-none font-semibold tracking-[-0.01em]">{m.app.appName}</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-9 w-full items-center gap-2 rounded-lg border border-sidebar-border bg-background/60 px-2.5 text-sm text-muted-foreground transition-colors hover:border-ring/40 hover:text-foreground"
        >
          <SearchIcon className="size-4" aria-hidden="true" />
          <span className="flex-1 text-left">{m.app.searchLibrary}</span>
          <KbdGroup>
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
        </button>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isVideoRoute}>
                  <NavLink to="/">
                    <LibraryIcon />
                    <span>{m.app.nav.videos}</span>
                  </NavLink>
                </SidebarMenuButton>
                <SidebarMenuBadge>{library.videos.length}</SidebarMenuBadge>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isTopicIndex}>
                  <NavLink to="/topics" end>
                    <TagsIcon />
                    <span>{m.app.nav.topics}</span>
                  </NavLink>
                </SidebarMenuButton>
                <SidebarMenuBadge>{library.topics.length}</SidebarMenuBadge>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location.pathname === '/search'}>
                  <NavLink to="/search">
                    <TextSearchIcon />
                    <span>{m.app.nav.search}</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isImprovementsRoute}>
                  <NavLink to="/improvements">
                    <LightbulbIcon />
                    <span>{m.app.nav.improvements}</span>
                  </NavLink>
                </SidebarMenuButton>
                <SidebarMenuBadge>{activeProposalCount}</SidebarMenuBadge>
              </SidebarMenuItem>
              {import.meta.env.DEV ? (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={location.pathname === '/settings'}>
                    <NavLink to="/settings">
                      <SettingsIcon />
                      <span>{m.app.nav.settings}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ) : null}
              <InstallMenuItem />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>{m.app.nav.topics}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {library.topics.map((topic) => (
                <SidebarMenuItem key={topic.slug}>
                  <SidebarMenuButton
                    asChild
                    size="sm"
                    isActive={location.pathname === `/topics/${topic.slug}`}
                    title={m.app.topicTitle(m.common.counts.insights(topic.insights.length), m.common.counts.videos(topic.videoSlugs.length))}
                  >
                    <NavLink to={`/topics/${topic.slug}`}>
                      <span>{topic.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                  <SidebarMenuBadge className="tabular-nums" aria-label={m.common.counts.insights(topic.insights.length)}>
                    {topic.insights.length}
                  </SidebarMenuBadge>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-3 px-4 pb-4">
        <AgentJobSlot />
        <OfflineIndicator />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{m.app.appearance}</span>
          <ThemeSwitcher />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{m.common.languageLabel}</span>
          <LanguageSwitcher />
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
