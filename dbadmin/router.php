<?php
// Database panel for the Monitor server (Adminer, MySQL only).
// Reached only through the app at /dbadmin/. The MySQL server is always the private one inside
// this container, whatever is typed in the login form, so the panel cannot be pointed at other hosts.
if (isset($_POST["auth"]) && is_array($_POST["auth"])) {
    $_POST["auth"]["driver"] = "server";
    $_POST["auth"]["server"] = "127.0.0.1";
}
if (isset($_GET["server"]) || isset($_GET["username"])) {
    $_GET["server"] = "127.0.0.1";
}

function adminer_object() {
    class MonitorAdminer extends Adminer {
        function name() {
            return "Monitor database";
        }
        function loginFormField($name, $heading, $value) {
            if ($name == "server" || $name == "driver") {
                return "";   // fixed: the private MySQL in this container
            }
            return parent::loginFormField($name, $heading, $value);
        }
    }
    return new MonitorAdminer;
}

include __DIR__ . "/adminer.php";
