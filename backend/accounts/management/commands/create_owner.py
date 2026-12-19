from getpass import getpass
from django.core.management.base import BaseCommand, CommandError

from accounts.models import User


class Command(BaseCommand):
    help = "Create or update a Kalakriti Studio boutique owner account."

    def add_arguments(self, parser):
        parser.add_argument("--email", type=str, help="Owner email address")
        parser.add_argument("--name", type=str, help="Owner full name")
        parser.add_argument("--boutique", type=str, default="Kalakriti Studio", help="Boutique name")
        parser.add_argument("--password", type=str, help="Owner password (omit for secure prompt)")
        parser.add_argument("--phone", type=str, default="", help="Owner phone number")

    def handle(self, *args, **options):
        email = (options["email"] or input("Owner email: ")).strip().lower()
        if not email:
            raise CommandError("Email is required.")

        name = (options["name"] or input("Owner full name: ")).strip()
        if not name:
            raise CommandError("Full name is required.")

        password = options["password"]
        if not password:
            password = getpass("Password: ")
            confirm = getpass("Confirm password: ")
            if password != confirm:
                raise CommandError("Passwords do not match.")
        if len(password) < 8:
            raise CommandError("Password must be at least 8 characters long.")

        if User.objects.filter(email=email).exists():
            raise CommandError(f"An account with email {email} already exists.")

        user = User.objects.create_user(
            email=email,
            password=password,
            full_name=name,
            boutique_name=options["boutique"].strip() or "Kalakriti Studio",
            phone=options["phone"].strip(),
            is_staff=True,
        )
        self.stdout.write(self.style.SUCCESS(f"Created boutique owner account: {user.email}"))
