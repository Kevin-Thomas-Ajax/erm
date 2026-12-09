package com.example.resourcemanagement.security;

import com.example.resourcemanagement.entity.Role;
import com.example.resourcemanagement.entity.User;
import org.springframework.security.core.CredentialsContainer;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import java.util.Collection;
import java.util.List;

public final class UserPrincipal implements UserDetails, CredentialsContainer {
    private final Long id;
    private final String username;
    private final String email;
    private final Role role;
    private final boolean enabled;
    private String password;

    public UserPrincipal(Long id, String username, String email, String password, Role role, boolean enabled) {
        this.id = id;
        this.username = username;
        this.email = email;
        this.password = password;
        this.role = role;
        this.enabled = enabled;
    }

    public static UserPrincipal from(User user) {
        return new UserPrincipal(user.getId(), user.getUsername(), user.getEmail(), user.getPasswordHash(),
                user.getRole(), user.isEnabled());
    }

    public Long id() { return id; }
    public String username() { return username; }
    public String email() { return email; }
    public Role role() { return role; }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }

    @Override public String getPassword() { return password; }
    @Override public String getUsername() { return username; }
    @Override public boolean isAccountNonExpired() { return true; }
    @Override public boolean isAccountNonLocked() { return true; }
    @Override public boolean isCredentialsNonExpired() { return true; }
    @Override public boolean isEnabled() { return enabled; }

    @Override
    public void eraseCredentials() {
        password = null;
    }
}
