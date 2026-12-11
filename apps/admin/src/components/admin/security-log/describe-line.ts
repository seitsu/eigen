// What a line of the security log says in plain words, such as "Signed in with a 2FA code" or "Added Bob to Support",
// and who it says did it, for the Security log page's rows and its open line. The people a line names come in as
// references, which the page turns into names. A value this version does not know, such as an action a newer version
// wrote, reads as it was written.

import { formatDayMonth } from '@workspace/lib/date';
import { isRecord } from '@workspace/lib/guards';
import type { Reference } from '@workspace/lib/types/owner';
import { parseReference } from '@workspace/lib/types/owner';
import type { ProtocolRefusal, SecurityLogLine, SettingChanges, SignInMethod } from '@workspace/lib/types/security-log';

type NameOf = (ref: Reference) => string;
type LineOf<K extends SecurityLogLine['kind']> = Extract<SecurityLogLine, { kind: K }>;

const METHODS: Record<SignInMethod, string> = {
    password: 'a password',
    totp: 'a 2FA code',
    'backup-code': 'a backup code',
    sso: 'single sign-on',
    'guest-code': 'a guest code',
    invite: 'an invitation',
};

const CHANNELS: Record<'mail' | 'dav', string> = { mail: 'Mail', dav: 'Calendar, contacts or file' };

const REFUSALS: Record<ProtocolRefusal, string> = {
    'no-account': 'no account',
    deactivated: 'the account is deactivated',
    'wrong-password': 'wrong password',
    'wrong-app-password': 'wrong app password',
    'app-password-needed': 'needs an app password (2FA is on)',
};

// A web sign-in's counter is web-<method>-<outcome>, such as web-totp-failed.
const OUTCOMES: Record<Extract<LineOf<'sign-in'>, { via: 'web' }>['outcome'], [string, string]> = {
    ok: ['sign-ins', ''],
    'code-needed': ['sign-ins', ' waiting for a 2FA code'],
    failed: ['failed sign-ins', ''],
};

const OWN_CHANGES: Record<LineOf<'own-change'>['change'], string> = {
    password: 'password changes',
    'two-factor-on': 'turning on 2FA',
    'two-factor-off': 'turning off 2FA',
    'backup-codes': 'new backup codes',
    'app-password-created': 'new app passwords',
    'app-password-changed': 'app password changes',
    'app-password-deleted': 'deleted app passwords',
};

export function describeLine(line: SecurityLogLine, nameOf: NameOf): string {
    switch (line.kind) {
        case 'sign-in':
            return describeSignIn(line);
        case 'own-change':
            return describeOwnChange(line);
        case 'admin':
            return describeAdminAction(line, nameOf);
        case 'cap-reached': {
            return `Daily limit of ${line.cap.toLocaleString()} lines reached for ${describeCounted(line)}; no more today`;
        }
        case 'started':
            return `Eigen ${line.version} started`;
        default:
            return asWritten(line satisfies never, 'kind');
    }
}

// Who did what the line says: a member, ./eigen, the setup link's holder, or the server itself.
export function lineActor(line: SecurityLogLine, nameOf: NameOf): string {
    if (line.kind === 'admin') {
        if (line.by === 'cli') return './eigen on the server';
        if (line.by === 'setup') return 'The setup link';
        return nameOf(line.by);
    }
    if (line.kind === 'sign-in' || line.kind === 'own-change') {
        return line.who ? nameOf(line.who) : 'An address with no account';
    }
    if (line.kind === 'cap-reached' && line.who) return nameOf(line.who);
    return 'Server';
}

// Every person or team a line names, so the page can ask for their names at once. A value that is no reference, such
// as ./eigen's `cli` or one a newer version wrote, names no one.
export function lineReferences(line: SecurityLogLine): Reference[] {
    const values = [
        'who' in line ? line.who : undefined,
        'by' in line ? line.by : undefined,
        'target' in line ? line.target : undefined,
        'member' in line ? line.member : undefined,
    ];
    return values.flatMap((value) => (value ? (parseReference(value)?.ref ?? []) : []));
}

function describeSignIn(line: LineOf<'sign-in'>): string {
    if (line.via !== 'web') return `${named(CHANNELS, line.via)} sign-in refused: ${named(REFUSALS, line.reason)}`;
    switch (line.outcome) {
        case 'ok':
            return `Signed in with ${signInMethod(line)}${line.trustedDevice ? ' (trusted browser)' : ''}`;
        case 'code-needed':
            return 'Right password, 2FA code pending';
        case 'failed':
            return `Sign-in with ${signInMethod(line)} failed`;
        default:
            return asWritten(line satisfies never, 'outcome');
    }
}

function signInMethod({ method, provider }: { method: string; provider?: string }): string {
    return method === 'sso' && provider ? `${METHODS.sso} (${provider})` : named(METHODS, method);
}

// What a full counter counted: one way of signing in with one outcome, or one kind of own change.
function describeCounted({ counted, provider }: LineOf<'cap-reached'>): string {
    const channel = /^(mail|dav)-failed$/.exec(counted)?.[1];
    if (channel) return `refused ${named(CHANNELS, channel).toLowerCase()} sign-ins`;
    const outcome = Object.entries(OUTCOMES).find(([key]) => counted.startsWith('web-') && counted.endsWith(`-${key}`));
    if (!outcome) return named(OWN_CHANGES, counted);
    const [key, [words, after]] = outcome;
    const method = counted.slice('web-'.length, -key.length - 1);
    return `${words} with ${signInMethod({ method, provider })}${after}`;
}

function describeOwnChange(line: LineOf<'own-change'>): string {
    switch (line.change) {
        case 'password':
            return `Changed their password${line.signedOutOthers ? ' and signed out their other browsers' : ''}`;
        case 'two-factor-on':
            return 'Turned on 2FA';
        case 'two-factor-off':
            return 'Turned off 2FA';
        case 'backup-codes':
            return 'Made new backup codes';
        case 'app-password-created':
            return `Created the app password “${line.name}”`;
        case 'app-password-changed':
            return line.turnedOff ? 'Turned off an app password' : 'Changed an app password';
        case 'app-password-deleted':
            return 'Deleted an app password';
        default:
            return asWritten(line satisfies never, 'change');
    }
}

function describeAdminAction(line: LineOf<'admin'>, nameOf: NameOf): string {
    switch (line.action) {
        case 'user.created':
            return `Created ${nameOf(line.target)} as ${line.role}${line.ssoOnly ? ', SSO only' : ''}`;
        case 'user.deleted':
            return `Deleted ${nameOf(line.target)}`;
        case 'user.password-reset':
            return `Reset the password of ${nameOf(line.target)}`;
        case 'user.two-factor-removed':
            return `Removed 2FA from ${nameOf(line.target)}`;
        case 'user.signed-out':
            return `Signed ${nameOf(line.target)} out everywhere`;
        case 'user.deactivated':
            return `Deactivated ${nameOf(line.target)}`;
        case 'user.reactivated':
            return `Reactivated ${nameOf(line.target)}`;
        case 'user.role-changed':
            return `Changed the role of ${nameOf(line.target)} from ${line.from} to ${line.to}`;
        case 'user.sso-allowed':
            return `Let ${nameOf(line.target)} sign in with SSO`;
        case 'team.created':
            return `Created the team ${line.name}`;
        case 'team.renamed':
            return `Renamed ${nameOf(line.target)} to ${line.name}`;
        case 'team.removed':
            return `Removed the team ${nameOf(line.target)}`;
        case 'team.member-added':
            return `Added ${nameOf(line.member)} to ${nameOf(line.target)}`;
        case 'team.member-removed':
            return `Removed ${nameOf(line.member)} from ${nameOf(line.target)}`;
        case 'team.settings-changed':
            return `Changed the settings of ${nameOf(line.target)}: ${paths(line.changed)}`;
        case 'team.address-changed':
            return line.to
                ? `Changed the address of ${nameOf(line.target)} to ${line.to}`
                : `Removed the address of ${nameOf(line.target)}`;
        case 'team.mount-added':
            return `Added the drive ${line.name} to ${nameOf(line.target)}`;
        case 'team.mount-changed':
            return `Changed a drive of ${nameOf(line.target)}: ${paths(line.changed)}`;
        case 'team.avatar-changed':
            return `${line.removed ? 'Removed' : 'Changed'} the picture of ${nameOf(line.target)}`;
        case 'settings.changed':
            return `Changed server settings: ${paths(line.changed)}`;
        case 'storage.s3-hardened':
            return `Hardened the bucket ${line.bucket}`;
        case 'org.renamed':
            return `Renamed the organization from ${line.from} to ${line.to}`;
        case 'sso.provider-added':
            return `Added the sign-in provider for ${line.domain}`;
        case 'sso.client-secret-changed':
            return `Changed the client secret for ${line.domain}`;
        case 'sso.provider-removed':
            return `Removed the sign-in provider for ${line.domain}`;
        case 'sso.domain-proven':
            return `Proved the domain ${line.domain}`;
        case 'server.setup-completed':
            return `Completed setup as ${nameOf(line.target)}`;
        case 'server.setup-link-created':
            return 'Made a setup link';
        case 'server.backup-started':
            return `Started a ${line.level === 'full-s3' ? 'full + S3' : 'full'} server backup`;
        case 'server.archive-deleted':
            return `Deleted the server archive ${line.archive}`;
        case 'server.archive-upload-started':
            return `Started uploading ${line.archive}`;
        // An archive whose name holds no home's reference names no home.
        case 'home.backup-started':
            return `Started a backup${line.target ? ` of ${nameOf(line.target)}` : ''}`;
        case 'home.archive-uploaded':
            return `Uploaded an archive${line.target ? ` for ${nameOf(line.target)}` : ''}`;
        case 'home.archive-downloaded':
            return `Downloaded the archive ${line.archive}${line.target ? ` of ${nameOf(line.target)}` : ''}`;
        case 'home.archive-deleted':
            return `Deleted the archive ${line.archive}${line.target ? ` of ${nameOf(line.target)}` : ''}`;
        case 'home.restore-started':
            return `Started restoring ${line.target ? nameOf(line.target) : 'a home'} from ${line.from}`;
        case 'home.safety-copy-deleted':
            return `Deleted a safety copy${line.target ? ` of ${nameOf(line.target)}` : ''}`;
        case 'waitlist.accepted':
            return `Accepted ${line.address} from the waitlist`;
        case 'waitlist.invite-resent':
            return `Resent the invite to ${line.address}`;
        case 'waitlist.rejected':
            return 'Rejected a waitlist entry';
        case 'waitlist.removed':
            return 'Deleted a waitlist entry';
        case 'security-log.read':
            return `Read the security log of ${formatDayMonth(new Date(`${line.day}T00:00:00Z`), { year: true, timeZone: 'UTC' })}`;
        default:
            return asWritten(line satisfies never, 'action');
    }
}

function paths(changed: SettingChanges): string {
    return Object.keys(changed).join(', ');
}

// The words for a value, or the value as written when a newer version wrote one this version has no words for.
function named(names: Record<string, string>, value: string): string {
    return Object.hasOwn(names, value) ? (names[value] ?? value) : value;
}

// The type says no line gets here, but a newer version may have written one, which the reader passed on.
function asWritten(line: unknown, field: string): string {
    return isRecord(line) ? String(line[field]) : '';
}
