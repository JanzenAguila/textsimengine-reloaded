import React from 'react';

export default function Logout() {
	function handleLogout() {
		sessionStorage.setItem("token", "");
		sessionStorage.clear();
		document.getElementById("clickToLogout").click();
	}

	return (
		<div>
			<a href="/#" onClick={handleLogout}>
				Logout
			</a>
			<a id="clickToLogout" href="/"> </a>
		</div>
	);
}
