    </main>
  </div>
</div>

<!-- Logout Confirmation Modal -->
<div id="logoutModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="logoutTitle">
  <div class="modal-box">
    <h3 id="logoutTitle">Are you sure you want to logout?</h3>
    <p>Your current session will be closed safely.</p>
    <div class="modal-actions">
      <form method="post" action="logout.php">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <button type="submit" class="btn btn-danger">Logout</button>
      </form>
      <button type="button" class="btn btn-secondary" onclick="closeLogoutModal()">Cancel</button>
    </div>
  </div>
</div>

<script>
function openLogoutModal() {
  document.getElementById('logoutModal').classList.add('open');
}
function closeLogoutModal() {
  document.getElementById('logoutModal').classList.remove('open');
}
document.getElementById('logoutModal').addEventListener('click', function (e) {
  if (e.target === this) closeLogoutModal();
});
</script>
</body>
</html>
