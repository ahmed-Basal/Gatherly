'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AppBar,
  Box,
  Button,
  Container,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import { useSession } from '@/core/auth/useSession';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { BrandLogo } from '@/ui/BrandLogo';
import { UserAvatar } from '@/ui/UserAvatar';
import { NotificationBell } from '@/modules/notifications/NotificationBell';

export function NavBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, hasRole, logout } = useSession();
  const { mode, tokens, toggleMode } = useThemeMode();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  const navLinkSx = (active: boolean) => ({
    color: active ? tokens.primaryDeep : tokens.textSecondary,
    bgcolor: active ? tokens.primarySoft : 'transparent',
    fontWeight: active ? 700 : 600,
    fontSize: '0.92rem',
    px: 1.75,
    py: 0.75,
    borderRadius: 2.5,
    '&:hover': {
      bgcolor: tokens.surfaceSubtle,
      color: tokens.textPrimary,
    },
  });

  const handleLogout = async () => {
    setMenuAnchor(null);
    await logout();
    router.push('/');
  };

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: mode === 'dark' ? 'rgba(10, 14, 26, 0.90)' : 'rgba(255, 255, 255, 0.90)',
        backdropFilter: 'blur(14px)',
        borderBottom: `1px solid ${tokens.border}`,
        borderLeft: 'none',
        borderRight: 'none',
        borderTop: 'none',
      }}
    >
      <Container maxWidth="lg">
        <Toolbar disableGutters sx={{ minHeight: 68, gap: 1.5 }}>
          <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center' }}>
            <BrandLogo />
          </Link>

          <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 0.75, ml: 3 }}>
            <Button component={Link} href="/activities" sx={navLinkSx(pathname.startsWith('/activities'))}>
              Activities
            </Button>
            {user && (
              <Button component={Link} href="/tickets" sx={navLinkSx(pathname.startsWith('/tickets'))}>
                My Tickets
              </Button>
            )}
            {hasRole('Organizer', 'Admin') && (
              <Button
                component={Link}
                href="/createActivity"
                sx={navLinkSx(pathname.startsWith('/createActivity'))}
              >
                Create Activity
              </Button>
            )}
            {hasRole('Admin') && (
              <Button component={Link} href="/admin" sx={navLinkSx(pathname.startsWith('/admin'))}>
                Admin
              </Button>
            )}
          </Box>

          <Box sx={{ flexGrow: 1 }} />

          <Tooltip title={mode === 'dark' ? 'Switch to light mode' : 'Switch to midnight dark mode'}>
            <IconButton
              aria-label="Toggle color mode"
              onClick={toggleMode}
              sx={{
                color: tokens.textSecondary,
                border: `1px solid ${tokens.border}`,
                borderRadius: 2.5,
                width: 38,
                height: 38,
                '&:hover': { borderColor: tokens.primary, color: tokens.primary },
              }}
            >
              {mode === 'dark' ? (
                <LightModeOutlinedIcon fontSize="small" />
              ) : (
                <DarkModeOutlinedIcon fontSize="small" />
              )}
            </IconButton>
          </Tooltip>

          {user ? (
            <>
              <NotificationBell enabled />
              <Button
                onClick={(e) => setMenuAnchor(e.currentTarget)}
                sx={{
                  px: 1.1,
                  py: 0.55,
                  borderRadius: 999,
                  border: `1px solid ${tokens.borderStrong}`,
                  bgcolor: tokens.surface,
                  color: tokens.textPrimary,
                  gap: 1.1,
                  '&:hover': { borderColor: tokens.primary, bgcolor: tokens.surfaceSubtle },
                }}
              >
                <UserAvatar displayName={user.displayName} imageUrl={user.imageUrl} size={30} />
                <Typography
                  variant="body2"
                  fontWeight={600}
                  sx={{ display: { xs: 'none', sm: 'block' }, pr: 0.75 }}
                >
                  {user.displayName}
                </Typography>
              </Button>

              <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={() => setMenuAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                PaperProps={{ sx: { mt: 1, minWidth: 215, borderRadius: 3, boxShadow: tokens.shadowDropdown } }}
              >
                <Box sx={{ px: 2, py: 1.2 }}>
                  <Typography variant="body2" fontWeight={700}>
                    {user.displayName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    @{user.username} · {user.roles[0]}
                  </Typography>
                </Box>
                <Divider />
                <MenuItem
                  component={Link}
                  href={`/profiles/${user.username}`}
                  onClick={() => setMenuAnchor(null)}
                  sx={{ gap: 1.25, py: 1.1 }}
                >
                  <PersonOutlineRoundedIcon fontSize="small" />
                  Profile
                </MenuItem>
                <MenuItem
                  component={Link}
                  href="/tickets"
                  onClick={() => setMenuAnchor(null)}
                  sx={{ gap: 1.25, py: 1.1 }}
                >
                  <ConfirmationNumberOutlinedIcon fontSize="small" />
                  My Tickets
                </MenuItem>
                {hasRole('Organizer', 'Admin') && (
                  <MenuItem
                    component={Link}
                    href="/createActivity"
                    onClick={() => setMenuAnchor(null)}
                    sx={{ gap: 1.25, py: 1.1 }}
                  >
                    <AddRoundedIcon fontSize="small" />
                    Create Activity
                  </MenuItem>
                )}
                {hasRole('Admin') && (
                  <MenuItem
                    component={Link}
                    href="/admin"
                    onClick={() => setMenuAnchor(null)}
                    sx={{ gap: 1.25, py: 1.1 }}
                  >
                    <AdminPanelSettingsOutlinedIcon fontSize="small" />
                    Admin Control Center
                  </MenuItem>
                )}
                <Divider />
                <MenuItem onClick={handleLogout} sx={{ gap: 1.25, py: 1.1, color: tokens.rose }}>
                  <LogoutRoundedIcon fontSize="small" />
                  Sign Out
                </MenuItem>
              </Menu>
            </>
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.1 }}>
              <Button component={Link} href="/login" variant="text" size="small" sx={{ color: tokens.textPrimary }}>
                Sign In
              </Button>
              <Button
                component={Link}
                href="/register"
                variant="contained"
                size="small"
                sx={{
                  background: 'linear-gradient(135deg, #0EA5E9 0%, #14B8A6 100%)',
                  px: 2.25,
                }}
              >
                Register
              </Button>
            </Box>
          )}
        </Toolbar>
      </Container>
    </AppBar>
  );
}
