<?php
/**
 * Plugin Name: Breakdance Icon Downloader
 * Description: Adds frontend icon download buttons for admins on Breakdance pages and exports SVGs with rendered styles baked in.
 * Version: 0.1.0
 * Author: S5 Labs
 * Text Domain: breakdance-icon-downloader
 */

if (!defined('ABSPATH')) {
    exit;
}

if (!class_exists('BD_Icon_Downloader_Plugin')) {
    final class BD_Icon_Downloader_Plugin {
        private const VERSION = '0.2.0';
        private const LICENSE_OPTION_KEY = 'bd_icon_downloader_licenses';
        private const LICENSE_PAGE_SLUG = 'bd-icon-downloader-licenses';
        private const LICENSE_SETTINGS_GROUP = 'bd_icon_downloader_licenses_settings';

        public function __construct() {
            add_action('wp_enqueue_scripts', [$this, 'enqueue_assets']);
            add_action('admin_bar_menu', [$this, 'add_admin_bar_toggle'], 100);
            add_action('admin_init', [$this, 'register_license_setting']);
            add_action('admin_menu', [$this, 'register_licenses_page']);
            add_filter(
                'plugin_action_links_' . plugin_basename(__FILE__),
                [$this, 'add_plugin_action_links']
            );
        }

        public function enqueue_assets(): void {
            if (!$this->should_enqueue()) {
                return;
            }

            $base_url = plugin_dir_url(__FILE__);

            wp_enqueue_style(
                'bd-icon-downloader',
                $base_url . 'assets/css/icon-download.css',
                [],
                self::VERSION
            );

            wp_enqueue_script(
                'bd-icon-downloader',
                $base_url . 'assets/js/icon-download.js',
                [],
                self::VERSION,
                true
            );

            wp_localize_script(
                'bd-icon-downloader',
                'BDIconDownloaderConfig',
                [
                    'wrapperSelector' => '.breakdance-icon-atom',
                    'gradientSvgClass' => 'breakdance-icon-atom-svg-gradient',
                    'processedAttribute' => 'data-bd-icon-download-ready',
                    'actionsClass' => 'bd-icon-download-actions',
                    'wrapperReadyClass' => 'bd-icon-download-ready',
                    'toggleNodeId' => 'wp-admin-bar-bd-icon-downloader-toggle',
                    'toggleLabelOn' => __('Icon Downloads: On', 'breakdance-icon-downloader'),
                    'toggleLabelOff' => __('Icon Downloads: Off', 'breakdance-icon-downloader'),
                    'downloadTitle' => __('Download icon as SVG', 'breakdance-icon-downloader'),
                    'editTitle' => __('Edit icon download options', 'breakdance-icon-downloader'),
                    'modalTitle' => __('Download Icon', 'breakdance-icon-downloader'),
                    'modalColorLabel' => __('Color', 'breakdance-icon-downloader'),
                    'modalFormatLabel' => __('File format', 'breakdance-icon-downloader'),
                    'modalFormatSvg' => __('SVG', 'breakdance-icon-downloader'),
                    'modalFormatPng' => __('PNG', 'breakdance-icon-downloader'),
                    'modalPngSizeLabel' => __('PNG size', 'breakdance-icon-downloader'),
                    'modalPngCustom' => __('Custom', 'breakdance-icon-downloader'),
                    'modalCustomResLabel' => __('Custom resolution', 'breakdance-icon-downloader'),
                    'modalCustomResPlaceholder' => __('e.g. 1024x1024', 'breakdance-icon-downloader'),
                    'modalCancel' => __('Cancel', 'breakdance-icon-downloader'),
                    'modalDownload' => __('Download', 'breakdance-icon-downloader'),
                    'filenamePrefix' => 'breakdance-icon',
                ]
            );
        }

        private function should_enqueue(): bool {
            if (is_admin()) {
                return false;
            }

            if (!is_user_logged_in()) {
                return false;
            }

            return current_user_can('manage_options');
        }

        public function add_admin_bar_toggle($admin_bar): void {
            if (!$this->should_enqueue() || !is_admin_bar_showing()) {
                return;
            }

            $admin_bar->add_node([
                'id' => 'bd-icon-downloader-toggle',
                'title' => __('Icon Downloads: On', 'breakdance-icon-downloader'),
                'href' => '#',
                'meta' => [
                    'class' => 'bd-icon-downloader-toggle',
                    'title' => __('Toggle icon downloader tools', 'breakdance-icon-downloader'),
                ],
            ]);
        }

        public function register_license_setting(): void {
            register_setting(
                self::LICENSE_SETTINGS_GROUP,
                self::LICENSE_OPTION_KEY,
                [
                    'type' => 'string',
                    'sanitize_callback' => [$this, 'sanitize_license_text'],
                    'default' => $this->get_default_license_text(),
                ]
            );

            if (get_option(self::LICENSE_OPTION_KEY, null) === null) {
                add_option(self::LICENSE_OPTION_KEY, $this->get_default_license_text());
            }
        }

        public function sanitize_license_text($value): string {
            if (!is_string($value)) {
                return '';
            }

            return str_replace(["\r\n", "\r"], "\n", $value);
        }

        public function register_licenses_page(): void {
            add_options_page(
                __('Breakdance Icon Licenses', 'breakdance-icon-downloader'),
                __('Breakdance Icon Licenses', 'breakdance-icon-downloader'),
                'manage_options',
                self::LICENSE_PAGE_SLUG,
                [$this, 'render_licenses_page']
            );
        }

        public function add_plugin_action_links(array $links): array {
            if (!current_user_can('manage_options')) {
                return $links;
            }

            $license_url = admin_url('options-general.php?page=' . self::LICENSE_PAGE_SLUG);
            $license_link = '<a href="' . esc_url($license_url) . '">' .
                esc_html__('Licenses', 'breakdance-icon-downloader') .
                '</a>';

            array_unshift($links, $license_link);

            return $links;
        }

        public function render_licenses_page(): void {
            if (!current_user_can('manage_options')) {
                return;
            }

            $license_text = get_option(self::LICENSE_OPTION_KEY, $this->get_default_license_text());
            ?>
            <div class="wrap">
                <h1><?php esc_html_e('Breakdance Icon Licenses', 'breakdance-icon-downloader'); ?></h1>
                <p><?php esc_html_e('Store third-party icon library licenses here for quick reference.', 'breakdance-icon-downloader'); ?></p>
                <form method="post" action="options.php">
                    <?php settings_fields(self::LICENSE_SETTINGS_GROUP); ?>
                    <textarea
                        name="<?php echo esc_attr(self::LICENSE_OPTION_KEY); ?>"
                        class="large-text code"
                        rows="30"
                    ><?php echo esc_textarea($license_text); ?></textarea>
                    <?php submit_button(__('Save Licenses', 'breakdance-icon-downloader')); ?>
                </form>
            </div>
            <?php
        }

        private function get_default_license_text(): string {
            return <<<'LICENSE_TEXT'
THIRD-PARTY LICENSES
====================

This website includes third-party assets and/or code. The following notices are provided to satisfy applicable license requirements.

------------------------------------------------------------
Lucide (ISC License) + Feather portions (MIT License)
------------------------------------------------------------

Lucide License
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2026 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2026.

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

The MIT License (MIT) (for portions derived from Feather)

Copyright (c) 2013-2026 Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

------------------------------------------------------------
@fluentui/react-icons-mdl2 (MIT License)
------------------------------------------------------------

@fluentui/react-icons-mdl2

Copyright (c) Microsoft Corporation

All rights reserved.

MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the ""Software""), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED _AS IS_, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

------------------------------------------------------------
Font Awesome Free 6 (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT)
------------------------------------------------------------

This site uses Font Awesome Free 6 icons as included with the Breakdance builder.

Font Awesome license summary (as indicated in the embedded SVG comment used by the library):

<!--! Font Awesome Free 6.5.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2023 Fonticons, Inc. -->

For full license details, see the Font Awesome Free license page:
https://fontawesome.com/license/free
LICENSE_TEXT;
        }
    }

    new BD_Icon_Downloader_Plugin();
}

if (!class_exists('S5Labs_Plugin_Updater')) {
    class S5Labs_Plugin_Updater {
        private $plugin_slug;
        private $plugin_file;
        private $update_server;
        private $plugin_data;
        private $cache_key;
        private $cache_allowed;
        private $license_key;

        public function __construct($plugin_file, $plugin_slug) {
            $this->plugin_file = $plugin_file;
            $this->plugin_slug = $plugin_slug;
            $this->update_server = 'https://updatehub.s5labs.io/api/wp-update';
            $this->cache_key = 's5labs_updater_' . $this->plugin_slug;
            $this->cache_allowed = true;
            $this->license_key = defined('S5LABS_LICENSE_KEY') ? S5LABS_LICENSE_KEY : '';

            add_filter('plugins_api', array($this, 'plugin_info'), 20, 3);
            add_filter('site_transient_update_plugins', array($this, 'check_update'));
            add_filter('plugin_action_links_' . plugin_basename($this->plugin_file), array($this, 'add_check_updates_link'));
            add_action('admin_init', array($this, 'handle_manual_update_check'));
            add_action('admin_notices', array($this, 'maybe_render_admin_notice'));
            add_action('upgrader_process_complete', array($this, 'clear_cache'), 10, 2);
        }

        private function get_plugin_data() {
            if (!function_exists('get_plugin_data')) {
                require_once ABSPATH . 'wp-admin/includes/plugin.php';
            }
            return get_plugin_data($this->plugin_file);
        }

        public function plugin_info($result, $action, $args) {
            if ($action !== 'plugin_information') {
                return $result;
            }

            if ($this->plugin_slug !== $args->slug) {
                return $result;
            }

            $remote = $this->request_info();

            if (!$remote) {
                return $result;
            }

            $result = new stdClass();
            $result->name = $remote->name;
            $result->slug = $remote->slug;
            $result->version = $remote->version;
            $result->tested = $remote->tested;
            $result->requires = $remote->requires;
            $result->requires_php = $remote->requires_php;
            $result->author = $remote->author;
            $result->author_profile = $remote->author_homepage;
            $result->download_link = $remote->download_url;
            $result->trunk = $remote->download_url;
            $result->homepage = $remote->homepage;
            $result->short_description = $remote->description;
            $result->sections = array(
                'description' => $remote->description,
                'changelog' => $remote->changelog,
            );

            if (!empty($remote->banners)) {
                $result->banners = array(
                    'low' => $remote->banners->low,
                    'high' => $remote->banners->high,
                );
            }

            if (!empty($remote->icons)) {
                $result->icons = array(
                    '1x' => $remote->icons->{'1x'},
                    '2x' => $remote->icons->{'2x'},
                );
            }

            return $result;
        }

        public function check_update($transient) {
            if (empty($transient->checked)) {
                return $transient;
            }

            $remote = $this->request_info();
            $plugin_data = $this->get_plugin_data();
            $current_version = $plugin_data['Version'] ?? '0.0.0';
            $plugin_basename = plugin_basename($this->plugin_file);

            if ($remote && version_compare(
                $current_version,
                $remote->version ?? '0.0.0',
                '<'
            ) && !empty($remote->download_url)
            ) {
                $result = new stdClass();
                $result->slug = $this->plugin_slug;
                $result->plugin = plugin_basename($this->plugin_file);
                $result->new_version = $remote->version;
                $result->tested = $remote->tested;
                $result->package = $remote->download_url;

                if (!empty($remote->icons)) {
                    $result->icons = array(
                        '1x' => $remote->icons->{'1x'},
                        '2x' => $remote->icons->{'2x'},
                    );
                }

                if (!empty($remote->banners)) {
                    $result->banners = array(
                        'low' => $remote->banners->low,
                        'high' => $remote->banners->high,
                    );
                }

                $transient->response[$result->plugin] = $result;
            } else {
                // Prevent WordPress from showing "Automatic update is unavailable"
                // when the update payload has no downloadable package.
                unset($transient->response[$plugin_basename]);
            }

            return $transient;
        }

        public function add_check_updates_link($links) {
            if (!is_admin() || !current_user_can('update_plugins')) {
                return $links;
            }

            $url = wp_nonce_url(
                add_query_arg(
                    array(
                        's5labs_action' => 'check_updates',
                        's5labs_plugin' => $this->plugin_slug,
                    ),
                    admin_url('plugins.php')
                ),
                's5labs_check_updates_' . $this->plugin_slug
            );

            $links[] = '<a href="' . esc_url($url) . '">' . esc_html__('Check for updates', 's5labs') . '</a>';
            return $links;
        }

        public function handle_manual_update_check() {
            if (!is_admin()) {
                return;
            }

            $action = isset($_GET['s5labs_action'])
                ? sanitize_text_field(wp_unslash($_GET['s5labs_action']))
                : '';
            $slug = isset($_GET['s5labs_plugin'])
                ? sanitize_text_field(wp_unslash($_GET['s5labs_plugin']))
                : '';

            if ($action !== 'check_updates' || $slug !== $this->plugin_slug) {
                return;
            }

            if (!current_user_can('update_plugins')) {
                return;
            }

            check_admin_referer('s5labs_check_updates_' . $this->plugin_slug);

            delete_transient($this->cache_key);
            delete_site_transient('update_plugins');

            $this->cache_allowed = false;
            wp_update_plugins();
            $this->cache_allowed = true;

            $redirect = add_query_arg(
                array('s5labs_checked' => $this->plugin_slug),
                admin_url('plugins.php')
            );
            wp_safe_redirect($redirect);
            exit;
        }

        public function maybe_render_admin_notice() {
            if (!is_admin() || !isset($_GET['s5labs_checked'])) {
                return;
            }

            $checked = sanitize_text_field(wp_unslash($_GET['s5labs_checked']));
            if ($checked !== $this->plugin_slug) {
                return;
            }

            echo '<div class="notice notice-success is-dismissible"><p>' .
                esc_html__('Plugin update check completed.', 's5labs') .
                '</p></div>';
        }

        private function request_info() {
            $remote = get_transient($this->cache_key);

            if ($remote === false || !$this->cache_allowed) {
                $response = wp_remote_get(
                    add_query_arg(
                        array_filter(array(
                            'site_url' => home_url(),
                            'license_key' => $this->license_key,
                            'installed_version' => $this->get_plugin_data()['Version'] ?? '',
                        )),
                        $this->update_server . '/' . $this->plugin_slug
                    ),
                    array(
                        'timeout' => 10,
                        'headers' => array(
                            'Accept' => 'application/json',
                        ),
                    )
                );

                if (is_wp_error($response) ||
                    wp_remote_retrieve_response_code($response) !== 200) {
                    return false;
                }

                $remote = json_decode(wp_remote_retrieve_body($response));

                if (!$remote) {
                    return false;
                }

                set_transient($this->cache_key, $remote, DAY_IN_SECONDS);
            }

            return $remote;
        }

        public function clear_cache($upgrader, $options) {
            if ($options['action'] === 'update' &&
                $options['type'] === 'plugin') {
                delete_transient($this->cache_key);
            }
        }
    }
}

new S5Labs_Plugin_Updater(__FILE__, 'breakdance-icon-downloader');
