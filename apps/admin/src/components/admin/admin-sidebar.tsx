// The Admin app's navigation sidebar: one link per admin page, such as users, teams, guests and the security log. The
// owner also sees the pages only the owner may open, such as server settings and guest access, and the waitlist
// while it is on. The root route renders it inside the app shell for every signed-in admin.

import { SidebarBody, SidebarItem, SidebarSection } from '@workspace/ui/components/layout/sidebar';
import {
    Building2,
    ClipboardList,
    KeyRound,
    ScrollText,
    Settings,
    UserPlus,
    UserRoundCheck,
    Users,
    UsersRound,
} from 'lucide-react';

type AdminSidebarProps = {
    condensed?: boolean;
    isOwner?: boolean;
    waitlistEnabled?: boolean;
};

export function AdminSidebar({ condensed = false, isOwner = false, waitlistEnabled = false }: AdminSidebarProps) {
    return (
        <SidebarBody>
            <SidebarSection condensed={condensed}>
                {isOwner && (
                    <>
                        <SidebarItem
                            icon={<Settings className="h-4 w-4" />}
                            label="Settings"
                            to="/settings"
                            condensed={condensed}
                        />
                        <SidebarItem
                            icon={<ClipboardList className="h-4 w-4" />}
                            label="Onboarding"
                            to="/onboarding"
                            condensed={condensed}
                        />
                        <SidebarItem
                            icon={<KeyRound className="h-4 w-4" />}
                            label="Guest access"
                            to="/guest-settings"
                            condensed={condensed}
                        />
                        <SidebarItem
                            icon={<Building2 className="h-4 w-4" />}
                            label="Single sign-on"
                            to="/sso"
                            condensed={condensed}
                        />
                    </>
                )}
                {isOwner && waitlistEnabled && (
                    <SidebarItem
                        icon={<UserPlus className="h-4 w-4" />}
                        label="Waitlist"
                        to="/waitlist"
                        condensed={condensed}
                    />
                )}
                <SidebarItem icon={<Users className="h-4 w-4" />} label="Users" to="/users" condensed={condensed} />
                <SidebarItem
                    icon={<UsersRound className="h-4 w-4" />}
                    label="Teams"
                    to="/teams"
                    condensed={condensed}
                />
                <SidebarItem
                    icon={<UserRoundCheck className="h-4 w-4" />}
                    label="Guests"
                    to="/guests"
                    condensed={condensed}
                />
                <SidebarItem
                    icon={<ScrollText className="h-4 w-4" />}
                    label="Security log"
                    to="/security-log"
                    condensed={condensed}
                />
            </SidebarSection>
        </SidebarBody>
    );
}
