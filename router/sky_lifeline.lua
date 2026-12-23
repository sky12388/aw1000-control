module("luci.controller.sky_lifeline", package.seeall)

function index()
    entry({"admin", "services", "lifeline"}, template("sky_lifeline"), _("Remote Lifeline"), 15).dependent = false
end
